import fs from "node:fs";
import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";

let vm;
let allocationBase = 0n;

try {
    console.log("1. Boot kernel");

    vm = await createKernel({
        worker: false,
        log: (message) => console.log("[kernel]", message),
    });

    const kernel = vm.kernel;
    const memory = kernel.memory;
    const exports = kernel.exports;

    if (!exports.kw_module_alloc || !exports.kw_module_free) {
        throw new Error("Kernel allocation exports are unavailable");
    }

    console.log("2. Allocate provider memory");

    allocationBase = BigInt.asUintN(
    64,
    exports.kw_module_alloc(4n)
    );

    if (allocationBase === 0n) {
        throw new Error("kw_module_alloc failed");
    }

    console.log("Provider allocation:", allocationBase.toString());

    console.log("3. Instantiate provider");

    const providerModule = new WebAssembly.Module(
        fs.readFileSync("libprovider32.so")
    );

    const providerImports = {
        env: {
            memory,
            __memory_base: new WebAssembly.Global(
                { value: "i64", mutable: false },
                allocationBase
            ),
            __memory_base32: new WebAssembly.Global(
                { value: "i32", mutable: false },
                Number(allocationBase)
            ),
        },
    };

    const provider = new WebAssembly.Instance(
        providerModule,
        providerImports
    );

    provider.exports.__wasm_call_ctors();

    const providerOffset = BigInt(
        provider.exports.shared_counter.value
    );

    const dataAddress = allocationBase + providerOffset;

    console.log("Provider exported offset:", providerOffset.toString());
    console.log("Provider data address:", dataAddress.toString());
    console.log(
        "Provider getter:",
        provider.exports.provider_get_counter()
    );

    console.log("4. Instantiate consumer");

    const consumerModule = new WebAssembly.Module(
        fs.readFileSync("libconsumer32.so")
    );

    const consumer = new WebAssembly.Instance(
        consumerModule,
        {
            env: { memory },
            "GOT.mem": {
                shared_counter: new WebAssembly.Global(
                    { value: "i64", mutable: true },
                    dataAddress
                ),
            },
        }
    );

    consumer.exports.__wasm_call_ctors();

    console.log(
        "Consumer initial value:",
        consumer.exports.consumer_get_counter()
    );

    console.log(
        "Consumer increment:",
        consumer.exports.consumer_increment()
    );

    console.log(
        "Provider after consumer increment:",
        provider.exports.provider_get_counter()
    );

    const view = new DataView(memory.buffer);
    const rawValue = view.getUint32(Number(dataAddress), true);

    console.log(
        "Raw memory value:",
        "0x" + rawValue.toString(16)
    );

    if (
        provider.exports.provider_get_counter() !== 101 ||
        consumer.exports.consumer_get_counter() !== 101 ||
        rawValue !== 101
    ) {
        throw new Error("Shared data-symbol test failed");
    }

    console.log("SUCCESS: GOT data-symbol resolution passed.");

} catch (error) {
    console.error("FAILURE:", error);
    process.exitCode = 1;

} finally {
    if (vm && allocationBase !== 0n) {
        vm.kernel.exports.kw_module_free(allocationBase);
    }

    if (vm) {
        await vm.stop({ reason: "Data-symbol GOT test complete" });
    }
}
