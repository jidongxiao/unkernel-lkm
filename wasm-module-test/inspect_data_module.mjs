import fs from "node:fs";

for (const filename of process.argv.slice(2)) {
    console.log(`\n===== ${filename} =====`);

    const module = new WebAssembly.Module(
        fs.readFileSync(filename)
    );

    console.log("Imports:");
    console.log(WebAssembly.Module.imports(module));

    console.log("Exports:");
    console.log(WebAssembly.Module.exports(module));
}
