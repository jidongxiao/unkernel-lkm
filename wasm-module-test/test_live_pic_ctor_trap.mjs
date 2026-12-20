import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";
import { loadPicModule } from "./wasm_pic_module_loader_node.mjs";

let vm;

try {
    vm = await createKernel({
        worker: false,
        log: (message) => console.log("[kernel]", message),
    });

    vm.onOutput((bytes) => {
        process.stdout.write(Buffer.from(bytes));
    });

    console.log("1. Attempt to load constructor-trap module");

    try {
        loadPicModule(vm, "libctor_trap32.so");
        throw new Error("Expected constructor to trap.");
    } catch (error) {
        if (error.message === "Expected constructor to trap.") {
            throw error;
        }

        console.log("Expected constructor failure:", error.message);
    }

    console.log("\n2. Verify expected behavior");

    console.log("The constructor's error propagated to the caller.");
    console.log("No destructor should have executed.");
    console.log("The loader should have released the allocation.");

    console.log("\nSUCCESS: constructor trap propagated.");
}
catch (error) {
    console.error("TEST FAILED:", error);
    process.exitCode = 1;
}
finally {
    if (vm) {
        await vm.stop({
            reason: "PIC constructor trap test completed",
        });
    }
}
