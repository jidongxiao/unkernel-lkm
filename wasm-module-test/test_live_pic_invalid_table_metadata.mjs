import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";
import { loadPicModule } from "./wasm_pic_module_loader_node.mjs";

let vm;

try {
    vm = await createKernel({
        worker: false,
        log: (message) => console.log("[kernel]", message)
    });

    vm.onOutput((bytes) => {
        process.stdout.write(Buffer.from(bytes));
    });

    let loadError;

    try {
        loadPicModule(vm, "libprovider_invalid_table.so");
    } catch (error) {
        loadError = error;
        console.log("Expected loading error:", error.message);
    }

    if (!loadError ||
        loadError.message !==
        "Module requests table entries but does not import a table.") {
        throw new Error("Unexpected module loading result.");
    }

    console.log("SUCCESS: inconsistent table metadata was rejected.");
} finally {
    if (vm) {
        await vm.stop({
            reason: "Invalid table metadata test completed."
        });
    }
}
