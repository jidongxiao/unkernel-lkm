import fs from "node:fs";
import { WasmModuleManager as ByteModuleManager } from "./wasm_module_manager.mjs";

export class WasmModuleManager extends ByteModuleManager {
    insmod(name, filename) {
        const bytes = fs.readFileSync(filename);
        return super.insmod(name, bytes);
    }
}
