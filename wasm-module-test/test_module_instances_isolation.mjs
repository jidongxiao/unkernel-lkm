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

    console.log("\n2. Load two instances of the same module");

    manager.insmod("A", "libmodule_instances32.so");
    manager.insmod("B", "libmodule_instances32.so");

    const A = manager.find("A");
    const B = manager.find("B");

    console.log("\n3. Verify initial .data and .bss");

    function u32(value) {
        return value >>> 0;
    }

    function show(label, module) {
        console.log(
            `${label}:`,
            "data=0x" +
                u32(module.exports.module_get_initialized()).toString(16),
            "bss=" +
                u32(module.exports.module_get_uninitialized())
        );
    }

    show("A", A);
    show("B", B);

    for (const [name, module] of [["A", A], ["B", B]]) {
        if (u32(module.exports.module_get_initialized()) !== 0x12345678 ||
            u32(module.exports.module_get_uninitialized()) !== 0) {
            throw new Error(`${name}: incorrect initial state`);
        }
    }

    console.log("\n4. Modify instance A");

    A.exports.module_set_values(0xaaaaaaaa, 111);
    show("A", A);
    show("B", B);

    if (u32(A.exports.module_get_initialized()) !== 0xaaaaaaaa ||
        u32(A.exports.module_get_uninitialized()) !== 111 ||
        u32(B.exports.module_get_initialized()) !== 0x12345678 ||
        u32(B.exports.module_get_uninitialized()) !== 0) {
        throw new Error("Instance A modified instance B's state");
    }

    console.log("\n5. Modify instance B");

    B.exports.module_set_values(0xbbbbbbbb, 222);
    show("A", A);
    show("B", B);

    if (u32(A.exports.module_get_initialized()) !== 0xaaaaaaaa ||
        u32(A.exports.module_get_uninitialized()) !== 111 ||
        u32(B.exports.module_get_initialized()) !== 0xbbbbbbbb ||
        u32(B.exports.module_get_uninitialized()) !== 222) {
        throw new Error("Instance B modified instance A's state");
    }

    console.log("\n6. Increment instance A");

    A.exports.module_increment();
    show("A", A);
    show("B", B);

    if (u32(A.exports.module_get_initialized()) !== 0xaaaaaaab ||
        u32(A.exports.module_get_uninitialized()) !== 112 ||
        u32(B.exports.module_get_initialized()) !== 0xbbbbbbbb ||
        u32(B.exports.module_get_uninitialized()) !== 222) {
        throw new Error("Instance isolation failed after increment");
    }

    console.log("\n7. Unload instance A");

    if (!manager.rmmod("A")) {
        throw new Error("Failed to unload instance A");
    }

    console.log("\n8. Verify instance B remains operational");

    B.exports.module_increment();
    show("B", B);

    if (u32(B.exports.module_get_initialized()) !== 0xbbbbbbbc ||
        u32(B.exports.module_get_uninitialized()) !== 223) {
        throw new Error("Instance B failed after unloading A");
    }

    console.log("\n9. Unload instance B");

    if (!manager.rmmod("B")) {
        throw new Error("Failed to unload instance B");
    }

    console.log(
        "\nSUCCESS: independent .data/.bss instance isolation passed."
    );

} catch (error) {
    console.error("\nTEST FAILED:", error);
    process.exitCode = 1;
} finally {
    if (vm) {
        await vm.stop({ reason: "Module instance isolation test complete" });
    }
}
