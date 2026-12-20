import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";
import { loadPicModule } from "./wasm_pic_module_loader_node.mjs";
import { readWasmModuleMetadata } from "./wasm_module_metadata.mjs";
import fs from "node:fs";

let vm;
let provider;
let consumer;
let consumerAllocation;

function loadConsumer(vm, filename, providerExports)
{
    const kernel = vm.kernel;
    const metadata = readWasmModuleMetadata(filename);
    const alignment = metadata.memoryAlignmentBytes;
    const allocationSize = metadata.memorySize + alignment - 1n;

    consumerAllocation = kernel.exports.kw_module_alloc(allocationSize);

    if (consumerAllocation === 0n) {
        throw new Error("Consumer allocation failed.");
    }

    const base = (consumerAllocation + alignment - 1n) &
                 ~(alignment - 1n);

    const module = new WebAssembly.Module(fs.readFileSync(filename));
    const imports = { env: {} };

    try {
        for (const item of WebAssembly.Module.imports(module)) {
            const { module: namespace, name, kind } = item;

            if (namespace !== "env") {
                throw new Error(`Unsupported namespace: ${namespace}`);
            }

            if (kind === "memory" && name === "memory") {
                imports.env[name] = kernel.memory;
            }
            else if (kind === "global" && name === "__memory_base") {
                imports.env[name] = new WebAssembly.Global(
                    { value: "i64", mutable: false }, base
                );
            }
            else if (kind === "global" && name === "__memory_base32") {
                imports.env[name] = new WebAssembly.Global(
                    { value: "i32", mutable: false }, Number(base)
                );
            }
            else if (kind === "function" &&
                     typeof providerExports[name] === "function") {
                imports.env[name] = providerExports[name];
                console.log(`[dependency] Resolved from provider: ${name}`);
            }
            else {
                throw new Error(
                    `Unresolved consumer import: ${namespace}.${name} (${kind})`
                );
            }
        }

        const instance = new WebAssembly.Instance(module, imports);

        if (typeof instance.exports.__wasm_call_ctors === "function") {
            instance.exports.__wasm_call_ctors();
        }

        return {
            module,
            instance,
            exports: instance.exports,
            memoryBase: base,
        };
    }
    catch (error) {
        kernel.exports.kw_module_free(consumerAllocation);
        consumerAllocation = undefined;
        throw error;
    }
}

try {
    vm = await createKernel({
        worker: false,
        log: (message) => console.log("[kernel]", message),
    });

    vm.onOutput((bytes) => {
        process.stdout.write(Buffer.from(bytes));
    });

    console.log("\n1. Load provider");
    provider = loadPicModule(vm, "test_pic_provider32.wasm");

    console.log("Provider initial counter:",
        provider.exports.provider_get_counter());

    console.log("\n2. Load consumer");
    consumer = loadConsumer(
        vm,
        "test_pic_consumer32.wasm",
        provider.exports
    );

    console.log("Consumer initial counter:",
        consumer.exports.consumer_get_counter());

    console.log("\n3. Call consumer.module_entry()");
    const result = consumer.exports.module_entry();

    console.log("Consumer returned:", result);
    console.log("Provider counter:",
        provider.exports.provider_get_counter());
    console.log("Consumer counter:",
        consumer.exports.consumer_get_counter());

    if (result !== 105 ||
        provider.exports.provider_get_counter() !== 105 ||
        consumer.exports.consumer_get_counter() !== 11) {
        throw new Error("Cross-module function call test failed.");
    }

    console.log("\nSUCCESS: consumer called provider and modified provider state.");
}
catch (error) {
    console.error("TEST FAILED:", error);
    process.exitCode = 1;
}
finally {
    if (consumerAllocation !== undefined && vm) {
        vm.kernel.exports.kw_module_free(consumerAllocation);
    }

    if (provider) {
        provider.unload();
    }

    if (vm) {
        await vm.stop({ reason: "PIC dependency test completed" });
    }
}
