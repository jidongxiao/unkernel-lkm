import fs from "node:fs";

const bytes = fs.readFileSync("test_print32.wasm");
const module = new WebAssembly.Module(bytes);

console.log("===== Module imports =====");
for (const item of WebAssembly.Module.imports(module)) {
    console.log(
        `module=${item.module}, name=${item.name}, kind=${item.kind}`
    );
}

console.log();
console.log("===== Module exports =====");
for (const item of WebAssembly.Module.exports(module)) {
    console.log(
        `name=${item.name}, kind=${item.kind}`
    );
}
