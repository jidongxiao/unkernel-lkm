import fs from "node:fs";
import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";

let vm;
let unsubscribe;

try {
    console.log("Booting Unkernel...");

    vm = await createKernel({
        log: (message) => console.log("[host]", message),
        worker: false,
    });

    // Capture actual guest console output.
    unsubscribe = vm.onOutput((bytes) => {
        process.stdout.write(Buffer.from(bytes));
    });

    console.log("Kernel instance created.");

    const module = new WebAssembly.Module(
        fs.readFileSync("test_print32.wasm")
    );

    const kernelExports = vm.kernel.exports;
    const kernelMemory = vm.kernel.memory;

    for (const name of [
        "kw_module_alloc",
        "kw_module_free",
        "kw_module_print",
    ]) {
        if (typeof kernelExports[name] !== "function") {
            throw new Error(`Kernel export missing: ${name}`);
        }
    }

    console.log("Required kernel exports verified.");

    const instance = new WebAssembly.Instance(module, {
        env: {
            memory: kernelMemory,
            kw_module_alloc: kernelExports.kw_module_alloc,
            kw_module_free: kernelExports.kw_module_free,
            kw_module_print: kernelExports.kw_module_print,
        },
    });

    console.log("External module instantiated.");

    const result = instance.exports.module_entry();

    console.log("module_entry() returned:", result);
    console.log("SUCCESS: external module called the kernel logging wrapper.");

} catch (error) {
    console.error("TEST FAILED:", error);
    process.exitCode = 1;
} finally {
    if (unsubscribe) {
        unsubscribe();
    }

    if (vm) {
        await vm.stop({ reason: "print wrapper test complete" });
        console.log("Kernel stopped.");
    }
}
