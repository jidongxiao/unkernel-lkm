import fs from "node:fs";
import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";

let vm;

try {
    console.log("Booting Unkernel...");

    vm = await createKernel({
        log: (message) => console.log("[kernel]", message),
    });

    const kernelExports = vm.kernel.exports;

    const module = new WebAssembly.Module(
        fs.readFileSync("test_persistent32.wasm")
    );

    const instance = new WebAssembly.Instance(module, {
        env: {
            memory: vm.kernel.memory,
            kw_module_alloc: kernelExports.kw_module_alloc,
            kw_module_free: kernelExports.kw_module_free,
        },
    });

    const e = instance.exports;

    console.log("Module instantiated.");

    console.log("\n1. Allocate persistent kernel memory");
    const allocated = e.module_alloc();
    console.log("module_alloc():", allocated);

    if (allocated !== 1)
        throw new Error("Allocation failed.");

    console.log("\n2. Read existing value and write a new value");
    const previous = e.module_read_write(0xabcdef01);
    console.log("Previous value: 0x" + previous.toString(16));

    if (previous !== 0x12345678)
        throw new Error("Persistent allocation did not retain its value.");

    console.log("\n3. Read again and verify the new value");
    const current = e.module_read_write(0x87654321) >>> 0;
    console.log("Previous value: 0x" + current.toString(16));

    if (current !== 0xabcdef01)
        throw new Error("Persistent modification failed.");

    console.log("\n4. Free persistent allocation");
    const freed = e.module_free();
    console.log("module_free():", freed);

    if (freed !== 1)
        throw new Error("Free failed.");

    console.log("\n5. Verify second free is rejected");
    const secondFree = e.module_free();
    console.log("module_free():", secondFree);

    if (secondFree !== 0)
        throw new Error("Unexpected second free.");

    console.log("\nSUCCESS: persistent kernel allocation lifecycle passed.");

} catch (error) {
    console.error("TEST FAILED:", error);
} finally {
    if (vm) {
        console.log("\nStopping Unkernel...");
        await vm.stop({ reason: "persistent allocation test complete" });
    }
}
