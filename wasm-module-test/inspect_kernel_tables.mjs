import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";

let vm;

try {
    vm = await createKernel({ worker: false });

    const table = vm.kernel.exports.__indirect_function_table;

    console.log("Kernel function table:");
    console.log("Type:", table.constructor.name);
    console.log("Current length:", table.length);

    console.log("\nFirst few entries:");

    for (let i = 0; i < Math.min(table.length, 5); i++) {
        console.log(i, table.get(i));
    }
} finally {
    if (vm) {
        await vm.stop({ reason: "Inspect kernel function table" });
    }
}
