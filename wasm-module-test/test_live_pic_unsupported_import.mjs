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

    console.log("1. Load module (expected unsupported import)");

    let loadError;

    try {
        loadPicModule(vm, "libunsupported_import32.so");
    }
    catch (error) {
        loadError = error;
        console.log("Expected loading error:", error.message);
    }

    console.log("\n2. Verify result");

    if (!loadError ||
        loadError.message !==
            "Unresolved function import: missing_kernel_function") {
        throw new Error("Unexpected module loading error.");
    }

    console.log("SUCCESS: unsupported import was rejected.");
}
catch (error) {
    console.error("TEST FAILED:", error);
    process.exitCode = 1;
}
finally {
    if (vm) {
        await vm.stop({
            reason: "PIC unsupported-import test completed",
        });
    }
}
