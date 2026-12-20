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

    console.log("\n1. Load A and B");

    A = loadPicModule(vm, "test_pic_lifecycle32.wasm");
    B = loadPicModule(vm, "test_pic_lifecycle32.wasm");

    console.log("A initial:", A.exports.module_get_counter());
    console.log("B initial:", B.exports.module_get_counter());

    if (A.exports.module_get_counter() !== 0x12345678 ||
        B.exports.module_get_counter() !== 0x12345678) {
        throw new Error("Initial data isolation failed.");
    }

    console.log("\n2. Initialize A");

    A.initialize();

    console.log("A:", A.exports.module_get_counter());
    console.log("B:", B.exports.module_get_counter());

    if (A.exports.module_get_counter() !== 100 ||
        B.exports.module_get_counter() !== 0x12345678) {
        throw new Error("A initialization affected B.");
    }

    console.log("\n3. Initialize B");

    B.initialize();

    console.log("A:", A.exports.module_get_counter());
    console.log("B:", B.exports.module_get_counter());

    if (A.exports.module_get_counter() !== 100 ||
        B.exports.module_get_counter() !== 100) {
        throw new Error("Independent initialization failed.");
    }

    console.log("\n4. Unload A");

    console.log("A unload:", A.unload());
    console.log("A unloaded:", A.unloaded);
    console.log("B unloaded:", B.unloaded);

    if (!A.unloaded || B.unloaded) {
        throw new Error("Unloading A affected B.");
    }

    console.log("\n5. Verify B remains operational");

    console.log("B counter:", B.exports.module_get_counter());

    if (B.exports.module_get_counter() !== 100) {
        throw new Error("B was damaged when A was unloaded.");
    }

    console.log("\n6. Unload B");

    console.log("B unload:", B.unload());

    if (!B.unloaded) {
        throw new Error("B unload failed.");
    }

    console.log("\nSUCCESS: two-instance lifecycle and isolation passed.");
}
catch (error) {
    console.error("TEST FAILED:", error);
    process.exitCode = 1;
}
finally {
    if (A && !A.unloaded) A.unload();
    if (B && !B.unloaded) B.unload();

    if (vm) {
        await vm.stop({ reason: "two-instance lifecycle test completed" });
    }
}
