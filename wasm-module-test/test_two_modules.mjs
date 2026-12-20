import fs from "node:fs";
import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";

let vm;

try {
    console.log("Booting Unkernel...");

    vm = await createKernel({
        log: (message) => console.log("[kernel]", message),
    });

    const kernelExports = vm.kernel.exports;

    const module = new WebAssembly.Module(
        fs.readFileSync("test_persistent32.wasm")
    );

    const imports = {
        env: {
            memory: vm.kernel.memory,
            kw_module_alloc: kernelExports.kw_module_alloc,
            kw_module_free: kernelExports.kw_module_free,
        },
    };

    const instanceA = new WebAssembly.Instance(module, imports);
    const instanceB = new WebAssembly.Instance(module, imports);

    const A = instanceA.exports;
    const B = instanceB.exports;

    console.log("Two module instances created.");

    console.log("\n1. Allocate from A");
    console.log("A.module_alloc():", A.module_alloc());

    console.log("\n2. Allocate from B");
    console.log("B.module_alloc():", B.module_alloc());

    console.log("\n3. Read initial value from A");
    console.log("A:", (A.module_read_write(0) >>> 0).toString(16));

    console.log("\n4. Read initial value from B");
    console.log("B:", (B.module_read_write(0) >>> 0).toString(16));

    console.log("\n5. Modify A");
    console.log("A previous:", (A.module_read_write(0xaaaaaaaa) >>> 0).toString(16));

    console.log("\n6. Modify B");
    console.log("B previous:", (B.module_read_write(0xbbbbbbbb) >>> 0).toString(16));

    console.log("\n7. Read A again");
    console.log("A:", (A.module_read_write(0) >>> 0).toString(16));

    console.log("\n8. Read B again");
    console.log("B:", (B.module_read_write(0) >>> 0).toString(16));

    console.log("\n9. Free both");
    console.log("A.module_free():", A.module_free());
    console.log("B.module_free():", B.module_free());

} catch (error) {
    console.error("TEST FAILED:", error);
} finally {
    if (vm) {
        console.log("\nStopping Unkernel...");
        await vm.stop({ reason: "two-module test complete" });
    }
}
