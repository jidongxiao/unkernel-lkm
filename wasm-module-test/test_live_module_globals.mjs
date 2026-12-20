import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";
import { loadKernelModule } from "./wasm_module_loader.mjs";

let vm;

try {
    console.log("Booting Unkernel...");

    vm = await createKernel({
        log: (message) => console.log("[host]", message),
        worker: false,
    });

    const A = loadKernelModule(
        vm, "test_module_globals32.wasm"
    ).exports;

    console.log("\n1. Load instance A");

    console.log("A .data:", "0x" +
        (A.module_get_initialized() >>> 0).toString(16));

    console.log("A .bss:", A.module_get_bss());

    A.module_set_initialized(0xaaaaaaaa);
    A.module_set_bss(0xbbbbbbbb);

    console.log("\n2. Modify A's static variables");

    console.log("A .data:", "0x" +
        (A.module_get_initialized() >>> 0).toString(16));

    console.log("A .bss:", "0x" +
        (A.module_get_bss() >>> 0).toString(16));

    console.log("\n3. Load instance B");

    const B = loadKernelModule(
        vm, "test_module_globals32.wasm"
    ).exports;

    console.log("\n4. Read both instances");

    console.log("A .data:", "0x" +
        (A.module_get_initialized() >>> 0).toString(16));

    console.log("B .data:", "0x" +
        (B.module_get_initialized() >>> 0).toString(16));

    console.log("A .bss:", "0x" +
        (A.module_get_bss() >>> 0).toString(16));

    console.log("B .bss:", "0x" +
        (B.module_get_bss() >>> 0).toString(16));

} catch (error) {
    console.error("TEST FAILED:", error);
    process.exitCode = 1;
} finally {
    if (vm) {
        await vm.stop({ reason: "module globals test complete" });
    }
}
