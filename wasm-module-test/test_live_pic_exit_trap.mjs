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
    A = loadPicModule(vm, "libmodule_exit_trap32.so");

    console.log("Value after constructor:", A.exports.module_get_value());

    console.log("\n2. Initialize module");
    A.initialize();

    console.log("Initialized:", A.initialized);

    console.log("\n3. Unload module (module_exit will trap)");

    try {
        A.unload();
        throw new Error("Expected module_exit() to trap.");
    } catch (error) {
        if (error.message === "Expected module_exit() to trap.") {
            throw error;
        }

        console.log("Expected unload error:", error.message);
    }

    console.log("\n4. Verify cleanup");
    console.log("Unloaded:", A.unloaded);

    if (!A.unloaded) {
        throw new Error("Module memory was not released.");
    }

    console.log("\nSUCCESS: module_exit() trap cleanup passed.");
}
catch (error) {
    console.error("TEST FAILED:", error);
    process.exitCode = 1;
}
finally {
    if (A && !A.unloaded) {
        try {
            A.unload();
        } catch (error) {
            console.error("Cleanup error:", error);
        }
    }

    if (vm) {
        await vm.stop({ reason: "PIC exit trap test completed" });
    }
}
