import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";
import { loadPicModule } from "./wasm_pic_module_loader_node.mjs";

let vm;
let A;
let B;

try {
    console.log("Booting Unkernel...");

    vm = await createKernel({
        worker: false,
        log: (message) => console.log("[kernel]", message),
    });

    console.log("Kernel initialized.\n");

    vm.onOutput((bytes) => {
        process.stdout.write(Buffer.from(bytes));
    });

    console.log("1. Load PIC instance A");
    A = loadPicModule(vm, "test_pic_import32.wasm");

    console.log("A counter before entry:",
        "0x" + (A.exports.module_get_counter() >>> 0).toString(16));

    console.log("\n2. Call module_entry() in A");
    console.log("A module_entry() returned:", A.exports.module_entry());

    console.log("A counter after entry:",
        "0x" + (A.exports.module_get_counter() >>> 0).toString(16));

    console.log("\n3. Load PIC instance B");
    B = loadPicModule(vm, "test_pic_import32.wasm");

    console.log("B counter before entry:",
        "0x" + (B.exports.module_get_counter() >>> 0).toString(16));

    console.log("\n4. Call module_entry() in B");
    console.log("B module_entry() returned:", B.exports.module_entry());

    console.log("B counter after entry:",
        "0x" + (B.exports.module_get_counter() >>> 0).toString(16));

    console.log("\n5. Verify independent module data");

    console.log("A counter:",
        "0x" + (A.exports.module_get_counter() >>> 0).toString(16));

    console.log("B counter:",
        "0x" + (B.exports.module_get_counter() >>> 0).toString(16));

    if ((A.exports.module_get_counter() >>> 0) !== 0x12345679 ||
        (B.exports.module_get_counter() >>> 0) !== 0x12345679) {
        throw new Error("PIC module data isolation test failed.");
    }

    console.log("\nSUCCESS: PIC imports and independent module data passed.");

    console.log("Destroy A:", A.destroy());
    console.log("Destroy B:", B.destroy());

    console.log("SUCCESS: both module allocations freed.");
}
catch (error) {
    console.error("TEST FAILED:", error);
    process.exitCode = 1;
}
finally {
    if (A) A.destroy();
    if (B) B.destroy();

    if (vm) {
        await vm.stop({ reason: "PIC module test completed" });
    }
}
