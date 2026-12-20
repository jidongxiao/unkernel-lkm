import { readWasmModuleMetadata } from "./wasm_module_metadata.mjs";

function alignUp(value, alignment)
{
    return (value + alignment - 1n) & ~(alignment - 1n);
}

function isPowerOfTwo(value)
{
    return value > 0n && (value & (value - 1n)) === 0n;
}

export function loadPicModule(vm, bytes, options = {})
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

    if (!(bytes instanceof Uint8Array)) {
        throw new TypeError("Module input must be a Uint8Array.");
    }

    const module = new WebAssembly.Module(bytes);
    const metadata = readWasmModuleMetadata(bytes);
    const moduleImports = WebAssembly.Module.imports(module);

    const alignment = metadata.memoryAlignmentBytes;
    const tableAlignment = metadata.tableAlignmentEntries;

    if (!isPowerOfTwo(alignment)) {
        throw new Error(`Invalid module memory alignment: ${alignment}`);
    }

    if (metadata.tableSize < 0n ||
        metadata.tableSize > BigInt(Number.MAX_SAFE_INTEGER)) {
        throw new Error(`Invalid module table size: ${metadata.tableSize}`);
    }

    if (!isPowerOfTwo(tableAlignment)) {
        throw new Error(
            `Invalid module table alignment: ${tableAlignment}`
        );
    }

    const needsTable = moduleImports.some(
        item => item.kind === "table"
    );

    if (metadata.tableSize > 0n && !needsTable) {
        throw new Error(
            "Module requests table entries but does not import a table."
        );
    }

    let allocationBase = 0n;
    let base = 0n;

    // Every module instance owns its own table and destructor registry.
    let table;

    const destructorRecords = [];

    let instance;
    let initialized = false;
    let unloaded = false;
    let finalized = false;

    function registerDestructor(functionIndex, argument, dso)
    {
        const index = Number(functionIndex);

        if (!Number.isSafeInteger(index) ||
            index < 0 ||
            !table ||
            index >= table.length) {
            return -1;
        }

        const callback = table.get(index);

        if (typeof callback !== "function") {
            return -1;
        }

        destructorRecords.push({
            functionIndex,
            argument,
            dso,
            active: true
        });

        return 0;
    }

    /*
     * Run callbacks in reverse registration order.
     *
     * dso === undefined means all DSOs.
     * dso === 0n also means all DSOs, following the usual
     * __cxa_finalize(NULL) convention.
     */
    function finalize(dso = undefined)
    {
        const finalizeAll =
            dso === undefined || BigInt(dso) === 0n;

        let firstError;

        for (let i = destructorRecords.length - 1; i >= 0; i--) {
            const record = destructorRecords[i];

            if (!record.active) {
                continue;
            }

            if (!finalizeAll && record.dso !== BigInt(dso)) {
                continue;
            }

            // Mark consumed before invocation to prevent reentrancy
            // or repeated finalization from invoking it twice.
            record.active = false;

            try {
                const callback = table.get(
                    Number(record.functionIndex)
                );

                if (typeof callback !== "function") {
                    throw new Error(
                        `Destructor table entry is invalid: ` +
                        `${record.functionIndex}`
                    );
                }

                callback(record.argument);
            }
            catch (error) {
                firstError ??= error;
            }
        }

        if (finalizeAll) {
            finalized = true;
        }

        if (firstError) {
            throw firstError;
        }

        return true;
    }

    function releaseMemory()
    {
        if (unloaded) {
            return false;
        }

        // Prevent repeated release attempts, even if the host free
        // function throws.
        unloaded = true;

        if (allocationBase !== 0n) {
            console.log(
                "[loader] Releasing module allocation:",
                "0x" + allocationBase.toString(16)
            );

            kernelExports.kw_module_free(allocationBase);

            console.log("[loader] Module allocation released.");
        }

        return true;
    }

    function cleanupAfterFailure(originalError)
    {
        try {
            if (instance && !finalized) {
                finalize();
            }
        }
        catch (cleanupError) {
            console.error(
                "[loader] Destructor cleanup failed:",
                cleanupError
            );
        }

        try {
            releaseMemory();
        }
        catch (cleanupError) {
            console.error(
                "[loader] Memory release failed:",
                cleanupError
            );
        }

        initialized = false;
        throw originalError;
    }

    try {
        if (metadata.memorySize > 0n) {
            const allocationSize =
                metadata.memorySize + alignment - 1n;

            allocationBase =
                kernelExports.kw_module_alloc(allocationSize);

            if (allocationBase === 0n) {
                throw new Error(
                    "Kernel module memory allocation failed."
                );
            }

            base = alignUp(allocationBase, alignment);

            if (base + metadata.memorySize > 0x100000000n ||
                base + metadata.memorySize >
                    BigInt(kernelMemory.buffer.byteLength)) {
                throw new Error(
                    "Module memory region is outside the supported memory range."
                );
            }

            // Clear the complete module memory region, including .bss.
            new Uint8Array(
                kernelMemory.buffer,
                Number(base),
                Number(metadata.memorySize)
            ).fill(0);
        }

        if (needsTable) {
            table = new WebAssembly.Table({
                element: "anyfunc",
                initial: Number(metadata.tableSize)
            });
        }

        const importsObject = {};

        for (const item of moduleImports) {
            const { module: namespace, name, kind } = item;

            importsObject[namespace] ??= {};

            if (namespace === "env") {
                if (kind === "memory" && name === "memory") {
                    importsObject.env.memory = kernelMemory;
                    console.log("[loader] Resolved memory: memory");
                    continue;
                }

                if (kind === "table" &&
                    name === "__indirect_function_table") {
                    if (!table) {
                        throw new Error(
                            "Module table import has no allocated table."
                        );
                    }

                    importsObject.env[name] = table;
                    console.log(
                        "[loader] Resolved private table: " +
                        name
                    );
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
                    importsObject.env[name] = new WebAssembly.Global(
                        { value: "i64", mutable: false },
                        0n
                    );

                    console.log(`[loader] Resolved global: ${name}`);
                    continue;
                }

                if (kind === "global" && name === "__table_base32") {
                    importsObject.env[name] = new WebAssembly.Global(
                        { value: "i32", mutable: false },
                        0
                    );

                    console.log(`[loader] Resolved global: ${name}`);
                    continue;
                }

                if (kind === "function" && name === "__cxa_atexit") {
                    importsObject.env[name] = registerDestructor;
                    console.log(
                        "[loader] Installed per-instance __cxa_atexit"
                    );
                    continue;
                }

                if (kind === "function" && name === "__cxa_finalize") {
                    importsObject.env[name] = dso => {
                        finalize(dso);
                    };

                    console.log(
                        "[loader] Installed per-instance __cxa_finalize"
                    );
                    continue;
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
             * LLD emits these as mutable i64 globals in GOT.mem.
             */
            if (namespace === "GOT.mem" && kind === "global") {
                if (typeof options.resolveData !== "function") {
                    throw new Error(
                        `Unresolved data import: ${namespace}.${name}`
                    );
                }

                const resolved = options.resolveData(name);

                if (!resolved) {
                    throw new Error(`Unresolved data symbol: ${name}`);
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
            console.log("[loader] Calling __wasm_call_ctors()");
            instance.exports.__wasm_call_ctors();
        }
    }
    catch (error) {
        cleanupAfterFailure(error);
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
            cleanupAfterFailure(error);
        }
    }

    function unload()
    {
        if (unloaded) {
            return false;
        }

        let firstError;

        try {
            if (initialized &&
                typeof instance.exports.module_exit === "function") {
                console.log("[loader] Calling module_exit()");
                instance.exports.module_exit();
            }
        }
        catch (error) {
            firstError = error;
        }

        try {
            if (!finalized) {
                console.log("[loader] Finalizing module destructors");
                finalize();
            }
        }
        catch (error) {
            firstError ??= error;
        }

        try {
            releaseMemory();
        }
        catch (error) {
            firstError ??= error;
        }
        finally {
            initialized = false;
        }

        console.log("[loader] Module unloaded.");

        if (firstError) {
            throw firstError;
        }

        return true;
    }

    console.log("[loader] Module loaded.");
    console.log(`[loader] Memory size: ${metadata.memorySize}`);
    console.log(`[loader] Memory base: ${base}`);
    console.log(`[loader] Table size: ${metadata.tableSize}`);

    return {
        module,
        instance,
        exports: instance.exports,
        memoryBase: base,
        allocationBase,
        table,
        initialize,
        finalize,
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
