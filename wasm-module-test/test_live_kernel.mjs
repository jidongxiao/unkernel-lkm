import fs from "node:fs";
import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";

let vm;

try {
    console.log("Booting Unkernel...");

    vm = await createKernel({
        log: (message) => console.log("[kernel]", message),
        onOutput: (bytes) => process.stdout.write(bytes),
    });

    console.log("\nKernel started.");

    // Get the actual function exported by the running kernel instance.
    const kernelExports = vm.kernel.exports;
    const abiFunction = kernelExports?.kw_abi_version;

    if (typeof abiFunction !== "function") {
        throw new Error("Running kernel does not export kw_abi_version");
    }

    console.log("Found kernel export: kw_abi_version");

    // Load the separately compiled and memory64-lowered test module.
    const bytes = fs.readFileSync("test_module32.wasm");
    const module = new WebAssembly.Module(bytes);

    console.log("Test module imports:", WebAssembly.Module.imports(module));
    console.log("Test module exports:", WebAssembly.Module.exports(module));

    // Link the module directly against the running kernel's function.
    const moduleInstance = await WebAssembly.instantiate(module, {
        env: {
            kw_abi_version: abiFunction,
        },
    });

    const result = moduleInstance.exports.module_entry();

    console.log("\nSUCCESS: separately compiled module called the running kernel.");
    console.log("kw_abi_version() returned:", result);

} catch (error) {
    console.error("\nTEST FAILED:", error);
    process.exitCode = 1;

} finally {
    if (vm) {
        console.log("\nStopping Unkernel...");
        await vm.stop({ reason: "module linking test complete" });
    }
}
