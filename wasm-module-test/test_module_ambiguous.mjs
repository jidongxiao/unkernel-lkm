import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";
import { WasmModuleManager } from "./wasm_module_manager_node.mjs";

let vm;
let manager;

try {
    vm = await createKernel({
        worker: false,
        log: (message) => console.log("[kernel]", message),
    });

    manager = new WasmModuleManager(vm);

    console.log("1. Load provider X");
    manager.insmod("X", "module_x32.wasm");

    console.log("\n2. Load provider Y");
    manager.insmod("Y", "module_y32.wasm");

    console.log("\n3. Attempt to load consumer Z");

    try {
        manager.insmod("Z", "module_z32.wasm");
        throw new Error("ERROR: ambiguous symbol was accepted.");
    }
    catch (error) {
        if (!error.message.includes("Ambiguous symbol")) {
            throw error;
        }

        console.log("Expected rejection:", error.message);
    }

    console.log("\n4. Verify providers remain loaded");

    if (!manager.find("X") || !manager.find("Y")) {
        throw new Error("Provider unexpectedly unloaded.");
    }

    if (manager.find("Z")) {
        throw new Error("Consumer Z should not be loaded.");
    }

    console.log("\nSUCCESS: ambiguous symbol test passed.");
}
finally {
    if (manager) {
        for (const name of ["Z", "Y", "X"]) {
            if (manager.find(name)) {
                manager.rmmod(name);
            }
        }
    }

    if (vm) {
        await vm.stop({ reason: "Ambiguous symbol test completed" });
    }
}
