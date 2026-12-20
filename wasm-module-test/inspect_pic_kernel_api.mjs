import fs from "node:fs";
import { readWasmModuleMetadata } from "./wasm_module_metadata.mjs";

const filename = "test_pic_kernel_api32.wasm";

const module = new WebAssembly.Module(
    fs.readFileSync(filename)
);

console.log("===== Imports =====");

for (const item of WebAssembly.Module.imports(module)) {
    console.log(item);
}

console.log("\n===== Exports =====");

for (const item of WebAssembly.Module.exports(module)) {
    console.log(item);
}

console.log("\n===== Metadata =====");

const metadata = readWasmModuleMetadata(filename);

console.log({
    memorySize: metadata.memorySize.toString(),
    memoryAlignment: metadata.memoryAlignment.toString(),
    memoryAlignmentBytes: metadata.memoryAlignmentBytes.toString(),
    tableSize: metadata.tableSize.toString(),
    tableAlignment: metadata.tableAlignment.toString(),
});
