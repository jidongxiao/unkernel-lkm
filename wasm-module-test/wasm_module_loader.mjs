import fs from "node:fs";

export function loadKernelModule(vm, filename) {
    const bytes = fs.readFileSync(filename);
    const module = new WebAssembly.Module(bytes);

    const kernelExports = vm.kernel.exports;
    const kernelMemory = vm.kernel.memory;

    if (!kernelExports || !kernelMemory) {
        throw new Error("Kernel is not initialized.");
    }

    const importsObject = {};

    for (const item of WebAssembly.Module.imports(module)) {
        const { module: namespace, name, kind } = item;

        if (namespace !== "env") {
            throw new Error(
                `Unsupported import namespace: ${namespace}.${name}`
            );
        }

        importsObject[namespace] ??= {};

        if (kind === "memory" && name === "memory") {
            importsObject[namespace][name] = kernelMemory;
            console.log(`[loader] Resolved memory: ${name}`);
            continue;
        }

        if (kind === "function") {
            const fn = kernelExports[name];

            if (typeof fn !== "function") {
                throw new Error(
                    `Unresolved kernel function: ${name}`
                );
            }

            importsObject[namespace][name] = fn;
            console.log(`[loader] Resolved function: ${name}`);
            continue;
        }

        throw new Error(
            `Unsupported import: ${namespace}.${name} (${kind})`
        );
    }

    const instance = new WebAssembly.Instance(
        module,
        importsObject
    );

    console.log("[loader] Module instantiated.");

    return {
        module,
        instance,
        exports: instance.exports,
    };
}
