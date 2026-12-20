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
    A = loadPicModule(vm, "libinit_failure32.so");

    console.log("\n2. Initialize module (expected to fail)");

    try {
        A.initialize();
        throw new Error("Expected module_init() to fail.");
    }
    catch (error) {
        if (error.message === "Expected module_init() to fail.") {
            throw error;
        }

        console.log("Expected initialization error:", error.message);

        if (error.message !== "module_init() failed with return value -1.") {
            throw new Error("Unexpected initialization error.");
        }
    }

    console.log("\n3. Verify cleanup state");
    console.log("Initialized:", A.initialized);
    console.log("Unloaded:", A.unloaded);

    if (A.initialized) {
        throw new Error("Module is still marked initialized.");
    }

    if (!A.unloaded) {
        throw new Error("Module was not marked unloaded.");
    }

    console.log("\nSUCCESS: initialization failure cleanup passed.");
}
catch (error) {
    console.error("TEST FAILED:", error);
    process.exitCode = 1;
}
finally {
    if (A && !A.unloaded) {
        try {
            A.unload();
        }
        catch (error) {
            console.error("Cleanup error:", error);
        }
    }

    if (vm) {
        await vm.stop({
            reason: "PIC initialization failure test completed",
        });
    }
}
