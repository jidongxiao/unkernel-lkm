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

    manager.insmod("provider", "libprovider32.so");

    console.log("\n3. Load consumer");

    manager.insmod("consumer", "libconsumer32.so");

    const provider = manager.find("provider");
    const consumer = manager.find("consumer");

    console.log(
        "Provider initial value:",
        provider.exports.provider_get_counter()
    );

    console.log(
        "Consumer initial value:",
        consumer.exports.consumer_get_counter()
    );

    console.log("\n4. Increment through consumer");

    const result = consumer.exports.consumer_increment();

    console.log("Consumer increment returned:", result);
    console.log(
        "Provider after increment:",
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
        throw new Error("Provider unload should have been rejected.");
    }
    catch (error) {
        if (!error.message.includes("required by consumer")) {
            throw error;
        }

        console.log("Expected rejection:", error.message);
    }

    console.log("\n7. Unload consumer and provider");

    manager.rmmod("consumer");
    manager.rmmod("provider");

    if (manager.lsmod().length !== 0) {
        throw new Error("Some modules remain loaded.");
    }

    console.log("\nSUCCESS: automatic data-symbol dependency test passed.");

}
finally {
    if (vm) {
        await vm.stop({ reason: "Data-symbol dependency test completed" });
    }
}
