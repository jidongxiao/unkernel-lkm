import fs from "node:fs";
import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";

let vm;
const handles = [];

try {
    console.log("Booting Unkernel...");

    vm = await createKernel({
        log: (message) => console.log("[kernel]", message),
    });

    const kernelExports = vm.kernel.exports;

    const module = new WebAssembly.Module(
        fs.readFileSync("test_two_modules32.wasm")
    );

    const imports = {
        env: {
            memory: vm.kernel.memory,
            kw_module_alloc: kernelExports.kw_module_alloc,
            kw_module_free: kernelExports.kw_module_free,
        },
    };

    const instanceA = new WebAssembly.Instance(module, imports);
    const instanceB = new WebAssembly.Instance(module, imports);

    const A = instanceA.exports;
    const B = instanceB.exports;

    console.log("Two module instances created.");

    console.log("\n1. Create independent state");

    const handleA = A.module_create();
    const handleB = B.module_create();

    console.log("Handle A:", handleA);
    console.log("Handle B:", handleB);

    if (handleA === 0n || handleB === 0n)
        throw new Error("Module state allocation failed.");

    handles.push({ exports: A, handle: handleA });
    handles.push({ exports: B, handle: handleB });

    if (handleA === handleB)
        throw new Error("Both instances received the same state handle.");

    console.log("\n2. Verify initial values");

    const initialA = A.module_read_write(handleA, 0) >>> 0;
    const initialB = B.module_read_write(handleB, 0) >>> 0;

    console.log("A:", "0x" + initialA.toString(16));
    console.log("B:", "0x" + initialB.toString(16));

    if (initialA !== 0x12345678 || initialB !== 0x12345678)
        throw new Error("Initial state verification failed.");

    console.log("\n3. Modify independently");

    A.module_read_write(handleA, 0xaaaaaaaa);
    B.module_read_write(handleB, 0xbbbbbbbb);

    console.log("\n4. Read back");

    const valueA = A.module_read_write(handleA, 0) >>> 0;
    const valueB = B.module_read_write(handleB, 0) >>> 0;

    console.log("A:", "0x" + valueA.toString(16));
    console.log("B:", "0x" + valueB.toString(16));

    if (valueA !== 0xaaaaaaaa || valueB !== 0xbbbbbbbb)
        throw new Error("Independent state verification failed.");

    console.log("\n5. Destroy both module states");

    for (const item of handles) {
        const result = item.exports.module_destroy(item.handle);
        console.log("Destroy:", result);

        if (result !== 1)
            throw new Error("Module state destruction failed.");
    }

    handles.length = 0;

    console.log("\nSUCCESS: two independent module states passed.");

} catch (error) {
    console.error("TEST FAILED:", error);
} finally {
    if (vm) {
        // Clean up any state that was allocated but not destroyed.
        for (const item of handles) {
            try {
                item.exports.module_destroy(item.handle);
            } catch (error) {
                console.error("Cleanup error:", error);
            }
        }

        console.log("\nStopping Unkernel...");
        await vm.stop({ reason: "two-module state test complete" });
    }
}
