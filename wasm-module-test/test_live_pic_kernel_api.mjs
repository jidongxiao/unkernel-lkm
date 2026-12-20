import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";
import { loadPicModule } from "./wasm_pic_module_loader_node.mjs";

let vm;
let A;

try {
    vm = await createKernel({
        worker: false,
        log: (message) => console.log("[kernel]", message),
    });

    vm.onOutput((bytes) => {
        process.stdout.write(Buffer.from(bytes));
    });

    console.log("Loading PIC module...");

    A = loadPicModule(vm, "test_pic_kernel_api32.wasm");

    console.log("Initial counter:",
        "0x" + (A.exports.module_get_counter() >>> 0).toString(16));

    const result = A.exports.module_entry();

    console.log("module_entry() returned:", result);

    console.log("Updated counter:",
        "0x" + (A.exports.module_get_counter() >>> 0).toString(16));

    if (result !== 1 ||
        (A.exports.module_get_counter() >>> 0) !== 0x12345679) {
        throw new Error("Kernel API test failed.");
    }

    console.log("SUCCESS: PIC module called kernel allocation, free, and print APIs.");
}
catch (error) {
    console.error("TEST FAILED:", error);
    process.exitCode = 1;
}
finally {
    if (A) A.destroy();
    if (vm) {
        await vm.stop({ reason: "PIC kernel API test completed" });
    }
}
