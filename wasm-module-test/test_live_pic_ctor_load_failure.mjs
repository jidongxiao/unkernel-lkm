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

    console.log("1. Load module (expected constructor trap)");

    let loadFailed = false;

    try {
        loadPicModule(vm, "libctor_load_failure32.so");
    }
    catch (error) {
        loadFailed = true;
        console.log("Expected loading error:", error.message);
    }

    console.log("\n2. Verify result");

    if (!loadFailed) {
        throw new Error("Expected module loading to fail.");
    }

    console.log("SUCCESS: constructor failure was caught.");
}
catch (error) {
    console.error("TEST FAILED:", error);
    process.exitCode = 1;
}
finally {
    if (vm) {
        await vm.stop({
            reason: "PIC constructor load-failure test completed",
        });
    }
}
