import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";
import { loadKernelModule } from "./wasm_module_loader.mjs";

let vm;
let unsubscribe;

try {
    console.log("Booting Unkernel...");

    vm = await createKernel({
        log: (message) => console.log("[host]", message),
        worker: false,
    });

    unsubscribe = vm.onOutput((bytes) => {
        process.stdout.write(Buffer.from(bytes));
    });

    console.log("Kernel instance created.");

    const loaded = loadKernelModule(
        vm,
        "test_print32.wasm"
    );

    if (typeof loaded.exports.module_entry !== "function") {
        throw new Error("Missing module_entry export.");
    }

    console.log("Calling module_entry()...");

    const result = loaded.exports.module_entry();

    console.log("module_entry() returned:", result);
    console.log("SUCCESS: automatic module loading passed.");

} catch (error) {
    console.error("TEST FAILED:", error);
    process.exitCode = 1;
} finally {
    if (unsubscribe) {
        unsubscribe();
    }

    if (vm) {
        await vm.stop({
            reason: "module loader test complete"
        });
        console.log("Kernel stopped.");
    }
}
