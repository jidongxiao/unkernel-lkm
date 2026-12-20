import fs from "node:fs";

for (const filename of [
    "test_module_globals_pic64.wasm",
    "test_module_globals_pic32.wasm",
]) {
    console.log("\n====", filename, "====");

    const bytes = fs.readFileSync(filename);
    const module = new WebAssembly.Module(bytes);

    for (const sectionName of ["dylink.0", "dylink"]) {
        const sections = WebAssembly.Module.customSections(
            module,
            sectionName
        );

        for (const section of sections) {
            const data = Buffer.from(section);

            console.log("Section:", sectionName);
            console.log("Size:", data.length);
            console.log("Hex:", data.toString("hex"));
            console.log("Bytes:", [...data]);
        }
    }
}
