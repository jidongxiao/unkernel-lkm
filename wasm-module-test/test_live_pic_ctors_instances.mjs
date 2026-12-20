import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";
import { loadPicModule } from "./wasm_pic_module_loader_node.mjs";

let vm;
let A;
let B;

try {
    vm = await createKernel({
        worker: false,
        log: (message) => console.log("[kernel]", message),
    });

    vm.onOutput((bytes) => {
        process.stdout.write(Buffer.from(bytes));
    });

    console.log("1. Load instance A");
    A = loadPicModule(vm, "libmodule_ctors32.so");

    console.log("\n2. Load instance B");
    B = loadPicModule(vm, "libmodule_ctors32.so");

    console.log("\n3. Verify independent initialization");

    console.log("A value:", A.exports.module_get_value());
    console.log("B value:", B.exports.module_get_value());

    if (A.exports.module_get_value() !== 110 ||
        B.exports.module_get_value() !== 110) {
        throw new Error("Independent constructor initialization failed.");
    }

    if (A.table === B.table) {
        throw new Error("Instances unexpectedly share a function table.");
    }

    console.log("Private tables are independent.");

    console.log("\n4. Finalize instance A");

    A.finalize();

    console.log("A value:", A.exports.module_get_value());
    console.log("A destructor count:",
        A.exports.module_get_destructor_count());

    console.log("B value:", B.exports.module_get_value());
    console.log("B destructor count:",
        B.exports.module_get_destructor_count());

    if (A.exports.module_get_value() !== 210 ||
        A.exports.module_get_destructor_count() !== 1 ||
        B.exports.module_get_value() !== 110 ||
        B.exports.module_get_destructor_count() !== 0) {
        throw new Error("Instance A finalization affected incorrect state.");
    }

    console.log("\n5. Finalize instance B");

    B.finalize();

    if (B.exports.module_get_value() !== 210 ||
        B.exports.module_get_destructor_count() !== 1) {
        throw new Error("Instance B finalization failed.");
    }

    console.log("\n6. Unload both instances");

    A.unload();
    B.unload();

    console.log("A unloaded:", A.unloaded);
    console.log("B unloaded:", B.unloaded);

    console.log(
        "\nSUCCESS: independent PIC constructor/destructor instances passed."
    );
}
catch (error) {
    console.error("TEST FAILED:", error);
    process.exitCode = 1;
}
finally {
    for (const module of [A, B]) {
        if (module && !module.unloaded) {
            try {
                module.unload();
            } catch (error) {
                console.error("Cleanup error:", error);
            }
        }
    }

    if (vm) {
        await vm.stop({
            reason: "PIC constructor instances test completed"
        });
    }
}
