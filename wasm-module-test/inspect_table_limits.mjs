import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";

let vm;

try {
    vm = await createKernel({ worker: false });

    const table = vm.kernel.exports.__indirect_function_table;

    console.log("Table length:", table.length);

    try {
        const oldLength = table.length;
        const result = table.grow(1);

        console.log("Table growth succeeded.");
        console.log("Old length:", result);
        console.log("New length:", table.length);

        table.grow(-1); // Deliberately invalid; do not use for shrinking.
    } catch (error) {
        console.log("Table growth result:", error.message);
    }
} finally {
    if (vm) {
        await vm.stop({ reason: "Inspect table limits" });
    }
}
