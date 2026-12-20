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

    manager.insmod("provider", "libmulti_provider32.so");

    console.log("\n3. Load consumer");

    manager.insmod("consumer", "libmulti_consumer32.so");

    const provider = manager.find("provider");
    const consumer = manager.find("consumer");

    console.log("\n4. Check initial values");

    console.log(
        "Provider counter:",
        provider.exports.provider_get_counter()
    );

    console.log(
        "Provider total:",
        provider.exports.provider_get_total()
    );

    console.log(
        "Consumer counter:",
        consumer.exports.consumer_get_counter()
    );

    console.log(
        "Consumer total:",
        consumer.exports.consumer_get_total()
    );

    if (consumer.exports.consumer_get_counter() !== 100 ||
        consumer.exports.consumer_get_total() !== 1000) {
        throw new Error("Initial data-symbol values are incorrect.");
    }

    console.log("\n5. Modify both variables through consumer");

    const counter = consumer.exports.consumer_increment_counter();
    const total = consumer.exports.consumer_increment_total(250);

    console.log("Consumer counter after increment:", counter);
    console.log("Consumer total after increment:", total);

    console.log("\n6. Verify provider sees both changes");

    const providerCounter = provider.exports.provider_get_counter();
    const providerTotal = provider.exports.provider_get_total();

    console.log("Provider counter:", providerCounter);
    console.log("Provider total:", providerTotal);

    if (providerCounter !== 101 || providerTotal !== 1250) {
        throw new Error("Provider did not observe the expected changes.");
    }

    console.log("\n7. Verify dependency tracking");

    console.log(JSON.stringify(
        manager.lsmod(),
        (_, value) => typeof value === "bigint" ? value.toString() : value,
        2
    ));

    const providerInfo = manager.lsmod().find(
        (item) => item.name === "provider"
    );

    if (!providerInfo.dependents.includes("consumer")) {
        throw new Error("Data-symbol dependency was not recorded.");
    }

    console.log("\n8. Test unload protection");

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

    console.log("\n9. Unload modules");

    manager.rmmod("consumer");
    manager.rmmod("provider");

    if (manager.lsmod().length !== 0) {
        throw new Error("Some modules remain loaded.");
    }

    console.log("\nSUCCESS: multiple data-symbol resolution passed.");

}
finally {
    if (vm) {
        await vm.stop({ reason: "Multiple data-symbol test completed" });
    }
}
