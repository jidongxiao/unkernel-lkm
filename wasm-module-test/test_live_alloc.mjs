import fs from "node:fs";
import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";

let vm;

try {
    console.log("Booting Unkernel...");

    vm = await createKernel({
        log: (message) => console.log("[kernel]", message),
    });

    console.log("Kernel instance created.");

    const kernelExports = vm.kernel.exports;
    const kernelMemory = vm.kernel.memory;

    for (const name of [
        "kw_module_alloc",
        "kw_module_free",
        "kw_abi_version",
    ]) {
        if (typeof kernelExports[name] !== "function") {
            throw new Error(`Missing kernel export: ${name}`);
        }
    }

    const module = new WebAssembly.Module(
        fs.readFileSync("test_alloc32.wasm")
    );

    const instance = new WebAssembly.Instance(module, {
        env: {
            memory: kernelMemory,
            kw_module_alloc: kernelExports.kw_module_alloc,
            kw_module_free: kernelExports.kw_module_free,
            kw_abi_version: kernelExports.kw_abi_version,
        },
    });

    console.log("Test module instantiated.");

    const input = 0x123456;
    console.log(`Calling module_test_alloc(0x${input.toString(16)})...`);

    const result = instance.exports.module_test_alloc(input);

    console.log(`Returned: 0x${result.toString(16)}`);
    console.log(`Kernel ABI version: ${result >>> 24}`);
    console.log(`Readback value: 0x${(result & 0x00ffffff).toString(16)}`);

    if ((result & 0x00ffffff) !== input) {
        throw new Error("Allocation/readback test failed.");
    }

    console.log("SUCCESS: kernel allocation and free calls completed.");
} catch (error) {
    console.error("TEST FAILED:", error);
} finally {
    if (vm) {
        console.log("Stopping Unkernel...");
        await vm.stop({ reason: "allocation test complete" });
    }
}
