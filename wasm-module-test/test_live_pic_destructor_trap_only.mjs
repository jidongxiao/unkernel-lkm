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
    A = loadPicModule(vm, "libdestructor_trap_only32.so");

    console.log("\n2. Initialize module and register callbacks");
    A.initialize();

    if (typeof A.exports.module_exit !== "function") {
        throw new Error("module_exit() is not exported.");
    }

    console.log("\n3. Unload module");
    try {
        A.unload();
        throw new Error("Expected destructor to trap.");
    } catch (error) {
        if (error.message === "Expected destructor to trap.") {
            throw error;
        }

        console.log("Expected unload error:", error.message);
    }

    console.log("\n4. Verify callback execution");

    const trappingCount = A.exports.module_get_trapping_count();
    const survivingCount = A.exports.module_get_surviving_count();

    console.log("Trapping callback count:", trappingCount);
    console.log("Surviving callback count:", survivingCount);

    if (trappingCount !== 1) {
        throw new Error("Trapping callback did not execute exactly once.");
    }

    if (survivingCount !== 1) {
        throw new Error("Surviving callback did not execute after the trap.");
    }

    console.log("\n5. Verify cleanup");
    console.log("Unloaded:", A.unloaded);

    if (!A.unloaded) {
        throw new Error("Module was not marked unloaded.");
    }

    console.log("\nSUCCESS: destructor-only trap handling passed.");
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
        await vm.stop({
            reason: "PIC destructor-only trap test completed",
        });
    }
}
