import fs from "node:fs";
import { readWasmModuleMetadata } from "./wasm_module_metadata.mjs";

function alignUp(value, alignment)
{
    return (value + alignment - 1n) & ~(alignment - 1n);
}

export function loadPicModule(vm, filename, options = {})
{
    const kernel = vm.kernel;
    const kernelExports = kernel.exports;
    const kernelMemory = kernel.memory;

    if (!kernelExports || !kernelMemory) {
        throw new Error("Kernel is not initialized.");
    }

    if (typeof kernelExports.kw_module_alloc !== "function" ||
        typeof kernelExports.kw_module_free !== "function") {
        throw new Error("Kernel allocation functions are unavailable.");
    }

    const bytes = fs.readFileSync(filename);
    const module = new WebAssembly.Module(bytes);
    const metadata = readWasmModuleMetadata(filename);

    if (metadata.tableSize !== 0n) {
        throw new Error("PIC modules requiring a table are not supported yet.");
    }

    const alignment = metadata.memoryAlignmentBytes;

    if (alignment <= 0n ||
        (alignment & (alignment - 1n)) !== 0n) {
        throw new Error(`Invalid module memory alignment: ${alignment}`);
    }

    let allocationBase = 0n;
    let base = 0n;

    if (metadata.memorySize > 0n) {
        const allocationSize = metadata.memorySize + alignment - 1n;

        allocationBase = kernelExports.kw_module_alloc(allocationSize);

        if (allocationBase === 0n) {
            throw new Error("Kernel module memory allocation failed.");
        }

        base = alignUp(allocationBase, alignment);

        if (base + metadata.memorySize > 0x100000000n ||
            base + metadata.memorySize >
                BigInt(kernelMemory.buffer.byteLength)) {
            kernelExports.kw_module_free(allocationBase);
            throw new Error(
                "Module memory region is outside the supported memory range."
            );
        }

        // Zero the complete module memory region.
        // This initializes .bss and prevents stale allocator contents
        // from becoming visible to the module.
        new Uint8Array(
            kernelMemory.buffer,
            Number(base),
            Number(metadata.memorySize)
        ).fill(0);
    }

    let instance;

    try {
        const importsObject = {};

        for (const item of WebAssembly.Module.imports(module)) {
            const { module: namespace, name, kind } = item;

            importsObject[namespace] ??= {};

            /*
             * Kernel imports and module-local memory configuration.
             */
            if (namespace === "env") {
                if (kind === "memory" && name === "memory") {
                    importsObject.env.memory = kernelMemory;
                    console.log(`[loader] Resolved memory: ${name}`);
                    continue;
                }

                if (kind === "global" && name === "__memory_base") {
                    importsObject.env[name] = new WebAssembly.Global(
                        { value: "i64", mutable: false },
                        base
                    );

                    console.log(`[loader] Resolved global: ${name}`);
                    continue;
                }

                if (kind === "global" && name === "__memory_base32") {
                    importsObject.env[name] = new WebAssembly.Global(
                        { value: "i32", mutable: false },
                        Number(base)
                    );

                    console.log(`[loader] Resolved global: ${name}`);
                    continue;
                }

                if (kind === "global" && name === "__table_base") {
                    throw new Error(
                        "Table-based PIC modules are not supported yet."
                    );
                }

                if (kind === "function") {
                    let fn = kernelExports[name];

                    if (typeof fn !== "function" &&
                        typeof options.resolveFunction === "function") {
                        fn = options.resolveFunction(name);
                    }

                    if (typeof fn !== "function") {
                        throw new Error(
                            `Unresolved function import: ${name}`
                        );
                    }

                    importsObject.env[name] = fn;

                    console.log(`[loader] Resolved function: ${name}`);
                    continue;
                }
            }

            /*
             * Dynamically resolved data-symbol imports.
             *
             * LLD emits these as mutable i64 globals in the GOT.mem
             * namespace for the memory64 PIC modules used here.
             *
             * The manager resolves the provider's exported global offset
             * and adds the provider's allocated memory base.
             */
            if (namespace === "GOT.mem" && kind === "global") {
                if (typeof options.resolveData !== "function") {
                    throw new Error(
                        `Unresolved data import: ${namespace}.${name}`
                    );
                }

                const resolved = options.resolveData(name);

                if (!resolved) {
                    throw new Error(
                        `Unresolved data symbol: ${name}`
                    );
                }

                const address = BigInt(resolved.address);

                importsObject["GOT.mem"][name] = new WebAssembly.Global(
                    { value: "i64", mutable: true },
                    address
                );

                console.log(
                    `[loader] Resolved data symbol ${name} from ` +
                    `${resolved.providerName} at ${address}`
                );

                continue;
            }

            throw new Error(
                `Unsupported import: ${namespace}.${name} (${kind})`
            );
        }

        instance = new WebAssembly.Instance(module, importsObject);

        if (typeof instance.exports.__wasm_call_ctors === "function") {
            instance.exports.__wasm_call_ctors();
        }
    }
    catch (error) {
        if (allocationBase !== 0n) {
            kernelExports.kw_module_free(allocationBase);
        }

        throw error;
    }

    let initialized = false;
    let unloaded = false;

    function releaseMemory()
    {
        if (unloaded) {
            return false;
        }

        if (allocationBase !== 0n) {
            kernelExports.kw_module_free(allocationBase);
        }

        unloaded = true;
        return true;
    }

    function initialize()
    {
        if (unloaded) {
            throw new Error("Cannot initialize an unloaded module.");
        }

        if (initialized) {
            throw new Error("Module has already been initialized.");
        }

        try {
            if (typeof instance.exports.module_init === "function") {
                console.log("[loader] Calling module_init()");

                const result = instance.exports.module_init();

                if (result !== 0) {
                    releaseMemory();

                    throw new Error(
                        `module_init() failed with return value ${result}.`
                    );
                }
            }

            initialized = true;
            console.log("[loader] Module initialized.");
            return true;
        }
        catch (error) {
            if (!unloaded) {
                releaseMemory();
            }

            throw error;
        }
    }

    function unload()
    {
        if (unloaded) {
            return false;
        }

        try {
            if (initialized &&
                typeof instance.exports.module_exit === "function") {
                console.log("[loader] Calling module_exit()");
                instance.exports.module_exit();
            }
        }
        finally {
            releaseMemory();
            initialized = false;
        }

        console.log("[loader] Module unloaded.");
        return true;
    }

    console.log(`[loader] Module loaded: ${filename}`);
    console.log(`[loader] Memory size: ${metadata.memorySize}`);
    console.log(`[loader] Memory base: ${base}`);

    return {
        module,
        instance,
        exports: instance.exports,
        memoryBase: base,
        allocationBase,
        initialize,
        unload,
        destroy: unload,

        get initialized() {
            return initialized;
        },

        get unloaded() {
            return unloaded;
        }
    };
}
