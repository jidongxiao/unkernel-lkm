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

    console.log("\n2. Initialize module");
    A.initialize();

    console.log("\n3. Unload module");
    try {
        A.unload();
        throw new Error("Expected unload() to trap.");
    } catch (error) {
        if (error.message === "Expected unload() to trap.") {
            throw error;
        }

        console.log("Expected unload error:", error.message);
    }

    console.log("\n4. Verify destructor execution");
    const trappingCount =
        A.exports.module_get_trapping_destructor_count();

    const survivingCount =
        A.exports.module_get_surviving_destructor_count();

    console.log("Trapping destructor count:", trappingCount);
    console.log("Surviving destructor count:", survivingCount);

    if (trappingCount !== 1) {
        throw new Error("Trapping destructor did not execute exactly once.");
    }

    if (survivingCount !== 1) {
        throw new Error("Surviving destructor did not execute after the trap.");
    }

    console.log("\n5. Verify module cleanup");
    console.log("Unloaded:", A.unloaded);

    if (!A.unloaded) {
        throw new Error("Module was not marked unloaded.");
    }

    console.log(
        "\nSUCCESS: module_exit and destructor trap cleanup passed."
    );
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
            reason: "PIC exit and destructor trap test completed",
        });
    }
}
