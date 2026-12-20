import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";
import { loadPicModule } from "./wasm_pic_module_loader_node.mjs";

let vm;
let A;

try {
    vm = await createKernel({
        worker: false,
        log: (message) => console.log("[kernel]", message),
    });

    vm.onOutput((bytes) => {
        process.stdout.write(Buffer.from(bytes));
    });

    console.log("1. Load constructor module");

    A = loadPicModule(vm, "libmodule_ctors32.so");

    const value = A.exports.module_get_value();
    const constructors = A.exports.module_get_constructor_count();
    const destructors = A.exports.module_get_destructor_count();

    console.log("Value after load:", value);
    console.log("Constructor count:", constructors);
    console.log("Destructor count:", destructors);

    if (value !== 110 || constructors !== 1 || destructors !== 0) {
        throw new Error("Constructor verification failed.");
    }

    console.log("\n2. Explicitly finalize destructors");

    A.finalize();

    const finalizedValue = A.exports.module_get_value();
    const finalizedConstructors =
        A.exports.module_get_constructor_count();
    const finalizedDestructors =
        A.exports.module_get_destructor_count();

    console.log("Value after finalize:", finalizedValue);
    console.log("Constructor count:", finalizedConstructors);
    console.log("Destructor count:", finalizedDestructors);

    if (finalizedValue !== 210 ||
        finalizedConstructors !== 1 ||
        finalizedDestructors !== 1) {
        throw new Error("Destructor verification failed.");
    }

    console.log("\n3. Unload module");

    A.unload();

    if (!A.unloaded) {
        throw new Error("Module memory was not released.");
    }

    console.log("Module unloaded:", A.unloaded);

    console.log("\n4. Verify repeated finalization is harmless");

    A.finalize();

    console.log("Repeated finalize completed.");

    console.log("\nSUCCESS: PIC constructors and destructors passed.");
}
catch (error) {
    console.error("TEST FAILED:", error);
    process.exitCode = 1;
}
finally {
    if (A && !A.unloaded) {
        try {
            A.unload();
        } catch (error) {
            console.error("Cleanup error:", error);
        }
    }

    if (vm) {
        await vm.stop({ reason: "PIC constructor test completed" });
    }
}
