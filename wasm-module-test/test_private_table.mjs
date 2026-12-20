import fs from "node:fs";

const filename = "libmodule_ctors32.so";
const bytes = fs.readFileSync(filename);
const module = new WebAssembly.Module(bytes);

console.log("Module imports:");
console.log(WebAssembly.Module.imports(module));

const table = new WebAssembly.Table({
    element: "anyfunc",
    initial: 1
});

console.log("Private table length:", table.length);
console.log("Initial entry:", table.get(0));

const imports = {
    env: {
        memory: new WebAssembly.Memory({ initial: 1 }),
        __indirect_function_table: table,
        __memory_base: new WebAssembly.Global(
            { value: "i64", mutable: false }, 0n
        ),
        __memory_base32: new WebAssembly.Global(
            { value: "i32", mutable: false }, 0
        ),
        __table_base: new WebAssembly.Global(
            { value: "i64", mutable: false }, 0n
        ),
        __table_base32: new WebAssembly.Global(
            { value: "i32", mutable: false }, 0
        ),
        kw_module_print: () => 0,
        __cxa_atexit: () => 0
    }
};

try {
    const instance = new WebAssembly.Instance(module, imports);

    console.log("Instantiation succeeded.");
    console.log("Table length:", table.length);
    console.log("Table entry 0:", table.get(0));
    console.log(
        "__wasm_call_ctors available:",
        typeof instance.exports.__wasm_call_ctors
    );
} catch (error) {
    console.error("Instantiation failed:", error);
    process.exitCode = 1;
}
