import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";
import { WasmModuleManager } from "./wasm_module_manager_node.mjs";

let vm;

try {
    console.log("1. Boot kernel");

    vm = await createKernel({
        worker: false,
        log: (message) => console.log("[kernel]", message),
    });

    const manager = new WasmModuleManager(vm);

    console.log("\n2. Load provider X");

    manager.insmod("X", "libdata_provider_x32.so");

    console.log("\n3. Load provider Y");

    manager.insmod("Y", "libdata_provider_y32.so");

    const X = manager.find("X");
    const Y = manager.find("Y");

    console.log("\n4. Verify provider values");

    console.log("X shared_value:", X.exports.provider_x_get());
    console.log("Y shared_value:", Y.exports.provider_y_get());

    if (X.exports.provider_x_get() !== 111 ||
        Y.exports.provider_y_get() !== 222) {
        throw new Error("Provider values are incorrect.");
    }

    console.log("\n5. Attempt to load ambiguous consumer");

    let rejected = false;

    try {
        manager.insmod(
            "consumer",
            "libdata_ambiguous_consumer32.so"
        );
    }
    catch (error) {
        console.log("Expected rejection:", error.message);

        if (!error.message.includes("Ambiguous data symbol shared_value")) {
            throw error;
        }

        rejected = true;
    }

    if (!rejected) {
        throw new Error("Ambiguous data import was not rejected.");
    }

    console.log("\n6. Verify providers remain operational");

    console.log("X shared_value:", X.exports.provider_x_get());
    console.log("Y shared_value:", Y.exports.provider_y_get());

    if (X.exports.provider_x_get() !== 111 ||
        Y.exports.provider_y_get() !== 222) {
        throw new Error("Provider state changed unexpectedly.");
    }

    console.log("\n7. Inspect manager state");

    console.log(JSON.stringify(
        manager.lsmod(),
        (_, value) => typeof value === "bigint" ? value.toString() : value,
        2
    ));

    if (manager.find("consumer")) {
        throw new Error("Rejected consumer was registered.");
    }

    if (manager.lsmod().length !== 2) {
        throw new Error("Unexpected number of loaded modules.");
    }

    console.log("\n8. Unload providers");

    manager.rmmod("X");
    manager.rmmod("Y");

    console.log("\nSUCCESS: ambiguous data-symbol test passed.");

}
finally {
    if (vm) {
        await vm.stop({ reason: "Ambiguous data-symbol test completed" });
    }
}
