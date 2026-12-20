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

    console.log("\n2. Load provider");

    manager.insmod(
        "provider",
        "test_pic_provider32.wasm"
    );

    console.log("\n3. Load consumer with provider dependency");

    manager.insmod(
        "consumer",
        "test_pic_consumer32.wasm",
        ["provider"]
    );

    const provider = manager.find("provider");
    const consumer = manager.find("consumer");

    console.log(
        "Provider initial counter:",
        provider.exports.provider_get_counter()
    );

    console.log(
        "Consumer initial counter:",
        consumer.exports.consumer_get_counter()
    );

    console.log("\n4. Call consumer");

    const result = consumer.exports.module_entry();

    console.log("Consumer returned:", result);
    console.log(
        "Provider counter:",
        provider.exports.provider_get_counter()
    );

    console.log("\n5. Inspect dependencies");

    console.log(JSON.stringify(
        manager.lsmod(),
        (_, value) => typeof value === "bigint" ? value.toString() : value,
        2
    ));

    console.log("\n6. Attempt to unload provider");

    try {
        manager.rmmod("provider");
        throw new Error("ERROR: provider unload should have been rejected.");
    }
    catch (error) {
        if (!error.message.includes("required by consumer")) {
            throw error;
        }

        console.log("Expected rejection:", error.message);
    }

    console.log("\n7. Unload consumer");

    manager.rmmod("consumer");

    console.log("\n8. Unload provider");

    manager.rmmod("provider");

    console.log("\nRemaining modules:", manager.lsmod().length);

    if (manager.lsmod().length !== 0) {
        throw new Error("Some modules remain loaded.");
    }

    console.log("\nSUCCESS: module dependency tests passed.");
}
finally {
    if (vm) {
        await vm.stop({ reason: "Dependency test completed" });
    }
}
