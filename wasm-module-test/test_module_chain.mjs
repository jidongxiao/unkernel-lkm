import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";
import { WasmModuleManager } from "./wasm_module_manager_node.mjs";

let vm;
let manager;

function expectUnloadRejected(name, expectedDependent)
{
    try {
        manager.rmmod(name);
        throw new Error(`${name} should not have been unloaded.`);
    }
    catch (error) {
        if (!error.message.includes(
            `required by ${expectedDependent}`
        )) {
            throw error;
        }

        console.log("Expected rejection:", error.message);
    }
}

try {
    console.log("1. Boot kernel");

    vm = await createKernel({
        worker: false,
        log: (message) => console.log("[kernel]", message),
    });

    manager = new WasmModuleManager(vm);

    console.log("\n2. Load module A");

    const A = manager.insmod("A", "module_a32.wasm");

    console.log(
        "A initial counter:",
        A.exports.a_get_counter()
    );

    console.log("\n3. Load module B");

    const B = manager.insmod("B", "module_b32.wasm");

    console.log(
        "B initial counter:",
        B.exports.b_get_counter()
    );

    console.log("\n4. Load module C");

    const C = manager.insmod("C", "module_c32.wasm");

    console.log(
        "C initial counter:",
        C.exports.c_get_counter()
    );

    console.log("\n5. Inspect dependency chain");

    console.log(JSON.stringify(
        manager.lsmod(),
        (_, value) =>
            typeof value === "bigint" ? value.toString() : value,
        2
    ));

    console.log("\n6. Call C -> B -> A");

    const result = C.exports.c_run();

    console.log("C returned:", result);
    console.log("A counter:", A.exports.a_get_counter());
    console.log("B counter:", B.exports.b_get_counter());
    console.log("C counter:", C.exports.c_get_counter());

    if ((result >>> 0) !== 106) {
        throw new Error(`Unexpected result: ${result}`);
    }

    if ((A.exports.a_get_counter() >>> 0) !== 106) {
        throw new Error("Module A state is incorrect.");
    }

    if ((B.exports.b_get_counter() >>> 0) !== 11) {
        throw new Error("Module B state is incorrect.");
    }

    if ((C.exports.c_get_counter() >>> 0) !== 2) {
        throw new Error("Module C state is incorrect.");
    }

    console.log("\n7. Attempt to unload A");

    expectUnloadRejected("A", "B");

    console.log("\n8. Attempt to unload B");

    expectUnloadRejected("B", "C");

    console.log("\n9. Unload C, B, A");

    manager.rmmod("C");
    manager.rmmod("B");
    manager.rmmod("A");

    if (manager.lsmod().length !== 0) {
        throw new Error("Some modules remain loaded.");
    }

    console.log("\nSUCCESS: three-module dependency chain passed.");
}
finally {
    if (manager) {
        // Clean up any modules left loaded, in reverse dependency order.
        for (const name of ["C", "B", "A"]) {
            if (manager.find(name)) {
                manager.rmmod(name);
            }
        }
    }

    if (vm) {
        await vm.stop({ reason: "Module chain test completed" });
    }
}
