import { loadPicModule } from "./wasm_pic_module_loader.mjs";

export class WasmModuleManager {
    constructor(vm) {
        this.vm = vm;
        this.modules = new Map();
        this.dependencies = new Map();
        this.dependents = new Map();
    }

    insmod(name, bytes) {
        if (this.modules.has(name)) {
            throw new Error(`Module already loaded: ${name}`);
        }

        if (!(bytes instanceof Uint8Array)) {
            throw new TypeError("Module input must be a Uint8Array.");
        }

        const usedProviders = new Set();

        const resolveFunction = (symbol) => {
            let resolved;
            let providerName;

            for (const [candidateName, candidateModule]
                of this.modules.entries()) {

                const candidate = candidateModule.exports[symbol];

                if (typeof candidate === "function") {
                    if (resolved) {
                        throw new Error(
                            `Ambiguous symbol ${symbol}: exported by ` +
                            `${providerName} and ${candidateName}.`
                        );
                    }

                    resolved = candidate;
                    providerName = candidateName;
                }
            }

            if (resolved) {
                usedProviders.add(providerName);
                console.log(
                    `[manager] Resolved function ${symbol} from ` +
                    `${providerName}`
                );
            }

            return resolved;
        };

        const resolveData = (symbol) => {
            let resolved;
            let providerName;

            for (const [candidateName, candidateModule]
                of this.modules.entries()) {

                const candidate = candidateModule.exports[symbol];

                if (!(candidate instanceof WebAssembly.Global)) {
                    continue;
                }

                if (resolved) {
                    throw new Error(
                        `Ambiguous data symbol ${symbol}: exported by ` +
                        `${providerName} and ${candidateName}.`
                    );
                }

                const offset = BigInt(candidate.value);
                const address = candidateModule.memoryBase + offset;

                resolved = { address };
                providerName = candidateName;
            }

            if (resolved) {
                usedProviders.add(providerName);

                console.log(
                    `[manager] Resolved data ${symbol} from ` +
                    `${providerName} at ${resolved.address}`
                );

                return {
                    ...resolved,
                    providerName,
                };
            }

            return undefined;
        };

        const module = loadPicModule(
            this.vm,
            bytes,
            {
                resolveFunction,
                resolveData,
            }
        );

        try {
            module.initialize();

            this.modules.set(name, module);
            this.dependencies.set(name, usedProviders);
            this.dependents.set(name, new Set());

            for (const provider of usedProviders) {
                this.dependents.get(provider).add(name);
            }

            console.log(
                `[manager] Loaded: ${name}; dependencies: ` +
                `${[...usedProviders].join(", ") || "(none)"}`
            );

            return module;
        }
        catch (error) {
            module.unload();
            throw error;
        }
    }

    find(name) {
        return this.modules.get(name);
    }

    lsmod() {
        return [...this.modules.entries()].map(([name, module]) => ({
            name,
            initialized: module.initialized,
            unloaded: module.unloaded,
            memoryBase: module.memoryBase,
            dependencies: [...this.dependencies.get(name)],
            dependents: [...this.dependents.get(name)],
        }));
    }

    rmmod(name) {
        const module = this.modules.get(name);

        if (!module) {
            throw new Error(`Module not loaded: ${name}`);
        }

        const dependents = this.dependents.get(name);

        if (dependents.size > 0) {
            throw new Error(
                `Cannot unload ${name}: required by ` +
                `${[...dependents].join(", ")}`
            );
        }

        module.unload();

        for (const provider of this.dependencies.get(name)) {
            this.dependents.get(provider).delete(name);
        }

        this.modules.delete(name);
        this.dependencies.delete(name);
        this.dependents.delete(name);

        console.log(`[manager] Unloaded: ${name}`);
        return true;
    }
}
