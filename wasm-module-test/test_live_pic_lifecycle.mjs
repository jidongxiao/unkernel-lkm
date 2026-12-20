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

    console.log("1. Load module");
    A = loadPicModule(vm, "test_pic_lifecycle32.wasm");

    console.log("Initial counter:", A.exports.module_get_counter());

    console.log("\n2. Initialize module");
    const initResult = A.exports.module_init();

    console.log("module_init() returned:", initResult);
    console.log("Counter after init:", A.exports.module_get_counter());

    if (initResult !== 0 || A.exports.module_get_counter() !== 100) {
        throw new Error("Module initialization failed.");
    }

    console.log("\n3. Unload module");
    A.exports.module_exit();

    console.log("Counter after exit:", A.exports.module_get_counter());

    if (A.exports.module_get_counter() !== 0) {
        throw new Error("Module exit failed.");
    }

    A.destroy();
    A = undefined;

    console.log("\nSUCCESS: module initialization and exit passed.");
}
catch (error) {
    console.error("TEST FAILED:", error);
    process.exitCode = 1;
}
finally {
    if (A) A.destroy();

    if (vm) {
        await vm.stop({ reason: "PIC lifecycle test completed" });
    }
}
