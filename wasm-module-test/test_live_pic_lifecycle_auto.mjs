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

    console.log("\n1. Load module");
    A = loadPicModule(vm, "test_pic_lifecycle32.wasm");

    console.log("Initial counter:", A.exports.module_get_counter());
    console.log("Initialized:", A.initialized);
    console.log("Unloaded:", A.unloaded);

    console.log("\n2. Initialize module");
    A.initialize();

    console.log("Counter:", A.exports.module_get_counter());
    console.log("Initialized:", A.initialized);

    if (A.exports.module_get_counter() !== 100) {
        throw new Error("Initialization check failed.");
    }

    console.log("\n3. Unload module");
    A.unload();

    console.log("Unloaded:", A.unloaded);

    if (!A.unloaded) {
        throw new Error("Unload check failed.");
    }

    console.log("\n4. Verify repeated unload is harmless");
    console.log("Second unload:", A.unload());

    console.log("\nSUCCESS: loader-managed lifecycle passed.");
}
catch (error) {
    console.error("TEST FAILED:", error);
    process.exitCode = 1;
}
finally {
    if (A && !A.unloaded) {
        A.unload();
    }

    if (vm) {
        await vm.stop({ reason: "PIC lifecycle test completed" });
    }
}
