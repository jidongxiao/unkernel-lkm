import fs from "node:fs";
import { loadPicModule as loadPicModuleFromBytes } from "./wasm_pic_module_loader.mjs";

export function loadPicModule(vm, filename, options = {}) {
    const bytes = fs.readFileSync(filename);
    return loadPicModuleFromBytes(vm, bytes, options);
}
