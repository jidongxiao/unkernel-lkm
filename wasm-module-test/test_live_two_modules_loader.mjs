import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";
import { loadKernelModule } from "./wasm_module_loader.mjs";

let vm;
let unsubscribe;

const handles = [];

try {
    console.log("Booting Unkernel...");

    vm = await createKernel({
        log: (message) => console.log("[host]", message),
        worker: false,
    });

    unsubscribe = vm.onOutput((bytes) => {
        process.stdout.write(Buffer.from(bytes));
    });

    console.log("Kernel instance created.");

    console.log("\n1. Load two independent module instances");

    const moduleA = loadKernelModule(
        vm,
        "test_two_modules32.wasm"
    );

    const moduleB = loadKernelModule(
        vm,
        "test_two_modules32.wasm"
    );

    const A = moduleA.exports;
    const B = moduleB.exports;

    console.log("Two module instances loaded.");

    console.log("\n2. Create independent state");

    const handleA = A.module_create();
    const handleB = B.module_create();

    console.log("Handle A:", handleA);
    console.log("Handle B:", handleB);

    if (handleA === 0n || handleB === 0n) {
        throw new Error("Module state allocation failed.");
    }

    handles.push({ exports: A, handle: handleA });
    handles.push({ exports: B, handle: handleB });

    if (handleA === handleB) {
        throw new Error("Both instances received the same state handle.");
    }

    console.log("\n3. Verify initial values");

    const initialA = A.module_read_write(handleA, 0) >>> 0;
    const initialB = B.module_read_write(handleB, 0) >>> 0;

    console.log("A:", "0x" + initialA.toString(16));
    console.log("B:", "0x" + initialB.toString(16));

    if (initialA !== 0x12345678 || initialB !== 0x12345678) {
        throw new Error("Initial state verification failed.");
    }

    console.log("\n4. Modify independently");

    A.module_read_write(handleA, 0xaaaaaaaa);
    B.module_read_write(handleB, 0xbbbbbbbb);

    console.log("\n5. Read back");

    const valueA = A.module_read_write(handleA, 0) >>> 0;
    const valueB = B.module_read_write(handleB, 0) >>> 0;

    console.log("A:", "0x" + valueA.toString(16));
    console.log("B:", "0x" + valueB.toString(16));

    if (valueA !== 0xaaaaaaaa || valueB !== 0xbbbbbbbb) {
        throw new Error("Independent state verification failed.");
    }

    console.log("\n6. Destroy both module states");

    for (const item of handles) {
        const result = item.exports.module_destroy(item.handle);

        console.log("Destroy:", result);

        if (result !== 1) {
            throw new Error("Module state destruction failed.");
        }
    }

    handles.length = 0;

    console.log("\nSUCCESS: loader passed the two-instance isolation test.");

} catch (error) {
    console.error("TEST FAILED:", error);
    process.exitCode = 1;

} finally {
    if (vm) {
        for (const item of handles) {
            try {
                item.exports.module_destroy(item.handle);
            } catch (error) {
                console.error("Cleanup error:", error);
            }
        }

        if (unsubscribe) {
            unsubscribe();
        }

        console.log("\nStopping Unkernel...");
        await vm.stop({ reason: "two-module loader test complete" });
    }
}
