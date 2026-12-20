import fs from "node:fs";
import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";
import { readWasmModuleMetadata } from "./wasm_module_metadata.mjs";

function u32(value) {
    return value >>> 0;
}

function hex(value) {
    return "0x" + u32(value).toString(16);
}

function alignUp(value, alignment) {
    return (value + alignment - 1n) & ~(alignment - 1n);
}

function loadPicModule(vm, filename) {
    const kernel = vm.kernel;
    const kernelExports = kernel.exports;
    const memory = kernel.memory;

    if (typeof kernelExports.kw_module_alloc !== "function" ||
        typeof kernelExports.kw_module_free !== "function") {
        throw new Error("Kernel allocation functions unavailable.");
    }

    // Read the module's actual memory requirements.
    const metadata = readWasmModuleMetadata(filename);

    if (metadata.tableSize !== 0n) {
        throw new Error(
            "This loader does not yet support module table allocation."
        );
    }

    const alignment = metadata.memoryAlignmentBytes;
    const allocationSize = metadata.memorySize + alignment - 1n;

    // Preserve the original pointer for freeing the allocation.
    const allocationBase = kernelExports.kw_module_alloc(allocationSize);

    if (allocationBase === 0n) {
        throw new Error("Kernel allocation failed.");
    }

    const base = alignUp(allocationBase, alignment);

    if (base + metadata.memorySize > 0x100000000n ||
        base + metadata.memorySize > BigInt(memory.buffer.byteLength)) {
        kernelExports.kw_module_free(allocationBase);
        throw new Error(`Invalid module memory region: ${base}`);
    }

    try {
        const module = new WebAssembly.Module(
            fs.readFileSync(filename)
        );

        const instance = new WebAssembly.Instance(module, {
            env: {
                memory,

                __memory_base: new WebAssembly.Global(
                    { value: "i64", mutable: false },
                    base
                ),

                __memory_base32: new WebAssembly.Global(
                    { value: "i32", mutable: false },
                    Number(base)
                ),
            },
        });

        console.log("[loader] Module loaded:", filename);
        console.log("[loader] Memory size:", metadata.memorySize.toString());
        console.log("[loader] Required alignment:", alignment.toString());
        console.log("[loader] Allocation base:", allocationBase);
        console.log("[loader] Aligned memory base:", base);

        let destroyed = false;

        return {
            metadata,
            allocationBase,
            base,
            instance,
            exports: instance.exports,

            destroy() {
                if (destroyed) return;

                kernelExports.kw_module_free(allocationBase);
                destroyed = true;
            },
        };

    } catch (error) {
        kernelExports.kw_module_free(allocationBase);
        throw error;
    }
}

let vm;
let A;
let B;

try {
    console.log("Booting Unkernel...");

    vm = await createKernel({
        worker: false,
        log: (message) => console.log("[kernel]", message),
    });

    console.log("Kernel initialized.");

    console.log("\n1. Load instance A");

    A = loadPicModule(vm, "test_module_globals_pic32.wasm");

    console.log("A .data:", hex(A.exports.module_get_initialized()));
    console.log("A .bss:", hex(A.exports.module_get_bss()));

    console.log("\n2. Modify instance A");

    A.exports.module_set_initialized(0xaaaaaaaa);
    A.exports.module_set_bss(0xbbbbbbbb);

    console.log("A .data:", hex(A.exports.module_get_initialized()));
    console.log("A .bss:", hex(A.exports.module_get_bss()));

    console.log("\n3. Load instance B");

    B = loadPicModule(vm, "test_module_globals_pic32.wasm");

    console.log("B .data:", hex(B.exports.module_get_initialized()));
    console.log("B .bss:", hex(B.exports.module_get_bss()));

    console.log("\n4. Modify instance B");

    B.exports.module_set_initialized(0xcccccccc);
    B.exports.module_set_bss(0xdddddddd);

    console.log("\n5. Verify independent instances");

    console.log("A .data:", hex(A.exports.module_get_initialized()));
    console.log("A .bss:", hex(A.exports.module_get_bss()));
    console.log("B .data:", hex(B.exports.module_get_initialized()));
    console.log("B .bss:", hex(B.exports.module_get_bss()));

    const passed =
        A.base !== B.base &&
        u32(A.exports.module_get_initialized()) === 0xaaaaaaaa &&
        u32(A.exports.module_get_bss()) === 0xbbbbbbbb &&
        u32(B.exports.module_get_initialized()) === 0xcccccccc &&
        u32(B.exports.module_get_bss()) === 0xdddddddd;

    if (!passed) {
        throw new Error("Automatic PIC module loading test FAILED.");
    }

    console.log("\nSUCCESS: automatic metadata-based PIC loading passed.");

    A.destroy();
    B.destroy();
    A = undefined;
    B = undefined;

    console.log("Both module allocations freed.");

} catch (error) {
    console.error("TEST FAILED:", error);
    process.exitCode = 1;

} finally {
    if (A) A.destroy();
    if (B) B.destroy();

    if (vm) {
        await vm.stop({ reason: "Automatic PIC module test complete" });
    }
}
