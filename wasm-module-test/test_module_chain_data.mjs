import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";
import { WasmModuleManager } from "./wasm_module_manager_node.mjs";

let vm;
let manager;

try {
    console.log("1. Boot kernel");

    vm = await createKernel({
        worker: false,
        log: (message) => console.log("[kernel]", message),
    });

    manager = new WasmModuleManager(vm);

    console.log("\n2. Load module A");
    manager.insmod("A", "libchain_data_a32.so");

    console.log("\n3. Load module B");
    manager.insmod("B", "libchain_data_b32.so");

    console.log("\n4. Load module C");
    manager.insmod("C", "libchain_data_c32.so");

    const A = manager.find("A");
    const B = manager.find("B");
    const C = manager.find("C");

    console.log("\n5. Verify initial data");

    console.log("A counter:", A.exports.a_get_counter());
    console.log("B counter:", B.exports.b_get_counter());

    if (A.exports.a_get_counter() !== 100 ||
        B.exports.b_get_counter() !== 100) {
        throw new Error("Unexpected initial counter value");
    }

    console.log("\n6. Invoke C -> B -> A");

    const result = C.exports.c_run();

    console.log("C result:", result);
    console.log("A counter:", A.exports.a_get_counter());
    console.log("B counter:", B.exports.b_get_counter());

    if (result !== 130 ||
        A.exports.a_get_counter() !== 130 ||
        B.exports.b_get_counter() !== 130) {
        throw new Error("Three-module data/function chain failed");
    }

    console.log("\n7. Inspect dependency graph");

    console.log(JSON.stringify(
        manager.lsmod(),
        (_, value) => typeof value === "bigint" ? value.toString() : value,
        2
    ));

    console.log("\n8. Verify unload protection");

    try {
        manager.rmmod("A");
        throw new Error("A should not unload while B depends on it");
    } catch (error) {
        if (!error.message.includes("required by B")) {
            throw error;
        }
        console.log("Expected rejection:", error.message);
    }

    try {
        manager.rmmod("B");
        throw new Error("B should not unload while C depends on it");
    } catch (error) {
        if (!error.message.includes("required by C")) {
            throw error;
        }
        console.log("Expected rejection:", error.message);
    }

    console.log("\n9. Unload in reverse dependency order");

    console.log("Unload C:", manager.rmmod("C"));
    console.log("Unload B:", manager.rmmod("B"));
    console.log("Unload A:", manager.rmmod("A"));

    console.log("\nSUCCESS: three-module data/function dependency chain passed.");

} catch (error) {
    console.error("\nTEST FAILED:", error);
    process.exitCode = 1;
} finally {
    if (vm) {
        await vm.stop({ reason: "Module chain test complete" });
    }
}
