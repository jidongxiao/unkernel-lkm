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
    const abiFunction = vm.kernel.exports?.kw_abi_version;

    if (typeof abiFunction !== "function") {
        throw new Error("kw_abi_version is not exported");
    }

    /*
     * Grow memory by one 64 KiB page.
     * The returned page index identifies memory beyond the
     * kernel's original 2 GiB memory.
     */
    const oldPages = kernelMemory.grow(1);
    const address = BigInt(oldPages * 65536);

    console.log("Original memory pages:", oldPages);
    console.log("Scratch address:", "0x" + address.toString(16));
    console.log("New memory size:", kernelMemory.buffer.byteLength);

    const bytes = fs.readFileSync("test_combined32.wasm");
    const module = new WebAssembly.Module(bytes);

    console.log("Module imports:", WebAssembly.Module.imports(module));
    console.log("Module exports:", WebAssembly.Module.exports(module));

    const instance = await WebAssembly.instantiate(module, {
        env: {
            memory: kernelMemory,
            kw_abi_version: abiFunction,
        },
    });

    console.log("Module instantiated.");

    const value = 0x12345678;

    const result = instance.exports.module_test(address, value);

    const expected = (7 << 24) | (value & 0x00ffffff);

    console.log("Expected result:", "0x" + expected.toString(16));
    console.log("Actual result:  ", "0x" + result.toString(16));

    if (result !== expected) {
        throw new Error("Combined test returned an unexpected result");
    }

    console.log("\nSUCCESS: module accessed kernel memory and called a kernel function.");

} catch (error) {
    console.error("\nTEST FAILED:", error);
    process.exitCode = 1;

} finally {
    if (vm) {
        console.log("\nStopping Unkernel...");
        await vm.stop({ reason: "combined module test complete" });
    }
}
