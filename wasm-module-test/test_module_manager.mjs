import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";
import { WasmModuleManager } from "./wasm_module_manager_node.mjs";

let vm;
let manager;

try {
    vm = await createKernel({
        worker: false,
        log: (message) => console.log("[kernel]", message),
    });

    vm.onOutput((bytes) => {
        process.stdout.write(Buffer.from(bytes));
    });

    manager = new WasmModuleManager(vm);

    console.log("\n1. insmod module_a");
    const A = manager.insmod("module_a", "test_pic_lifecycle32.wasm");

    console.log("\n2. insmod module_b");
    const B = manager.insmod("module_b", "test_pic_lifecycle32.wasm");

    console.log("\n3. lsmod");
    console.table(manager.lsmod());

    console.log("\n4. Verify independent state");

    if (A.exports.module_get_counter() !== 100 ||
        B.exports.module_get_counter() !== 100) {
        throw new Error("Module initialization failed.");
    }

    console.log("A:", A.exports.module_get_counter());
    console.log("B:", B.exports.module_get_counter());

    console.log("\n5. Reject duplicate name");

    let duplicateRejected = false;

    try {
        manager.insmod("module_a", "test_pic_lifecycle32.wasm");
    }
    catch (error) {
        duplicateRejected = true;
        console.log("Expected:", error.message);
    }

    if (!duplicateRejected) {
        throw new Error("Duplicate module name was accepted.");
    }

    console.log("\n6. rmmod module_a");
    manager.rmmod("module_a");

    console.log("\n7. lsmod");
    console.table(manager.lsmod());

    if (manager.find("module_a") !== undefined ||
        manager.find("module_b") !== B ||
        B.exports.module_get_counter() !== 100) {
        throw new Error("Registry or unload isolation failed.");
    }

    console.log("\n8. rmmod module_b");
    manager.rmmod("module_b");

    if (manager.lsmod().length !== 0) {
        throw new Error("Module registry is not empty.");
    }

    console.log("\nSUCCESS: module manager tests passed.");
}
catch (error) {
    console.error("TEST FAILED:", error);
    process.exitCode = 1;
}
finally {
    if (manager) {
        for (const { name } of manager.lsmod()) {
            manager.rmmod(name);
        }
    }

    if (vm) {
        await vm.stop({ reason: "module manager test completed" });
    }
}
