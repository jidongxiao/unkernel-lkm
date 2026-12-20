import fs from "node:fs";
import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";

let vm;

try {
    console.log("Booting Unkernel...");

    vm = await createKernel({
        log: (message) => console.log("[kernel]", message),
        onOutput: (bytes) => process.stdout.write(bytes),
    });

    console.log("\nKernel started.");

    const kernelMemory = vm.kernel.memory;

    if (!(kernelMemory instanceof WebAssembly.Memory)) {
        throw new Error("Kernel memory is not a WebAssembly.Memory");
    }

    console.log("Kernel memory acquired.");
    console.log("Memory buffer size:", kernelMemory.buffer.byteLength);

    const bytes = fs.readFileSync("test_memory32.wasm");
    const module = new WebAssembly.Module(bytes);

    const moduleInstance = await WebAssembly.instantiate(module, {
        env: {
            memory: kernelMemory,
        },
    });

    console.log("Module instantiated using kernel memory.");

    // Choose an address in the kernel's linear memory.
    // This is only a temporary test location; do not use it for
    // production module allocation.
    const address = 0x10000;
    const value = 0x12345678;

    const result = moduleInstance.exports.module_store_load(
        BigInt(address),
        value
    );

    console.log("Value written:", "0x" + value.toString(16));
    console.log("Value read:   ", "0x" + result.toString(16));

    if (result !== value) {
        throw new Error("Memory read-back did not match!");
    }

    console.log("\nSUCCESS: separately compiled module accessed kernel memory.");

} catch (error) {
    console.error("\nTEST FAILED:", error);
    process.exitCode = 1;

} finally {
    if (vm) {
        console.log("\nStopping Unkernel...");
        await vm.stop({ reason: "shared memory test complete" });
    }
}
