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

    console.log("\n1. Load wasm64 module");
    A = loadPicModule(vm, "/tmp/test_pic_lifecycle32_new.wasm");

    console.log("\n2. Initialize module");
    A.initialize();

    const initial = A.exports.module_get_counter();
    console.log("Counter after initialization:", initial);

    console.log("\n3. Increment counter");
    console.log("First increment:", A.exports.module_increment_counter());
    console.log("Second increment:", A.exports.module_increment_counter());
    console.log("Final counter:", A.exports.module_get_counter());

    if (initial !== 100 ||
        A.exports.module_get_counter() !== 102) {
        throw new Error("Counter test failed.");
    }

    console.log("\nSUCCESS: counter reached 102.");
}
catch (error) {
    console.error("TEST FAILED:", error);
    process.exitCode = 1;
}
finally {
    if (A && !A.unloaded) {
        A.unload();
    }

    if (vm) {
        await vm.stop({ reason: "PIC increment test completed" });
    }
}
