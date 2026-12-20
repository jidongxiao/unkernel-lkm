import fs from "node:fs";
import { createKernel } from "/home/xiaoj8/wasm/unkernel/js/node.ts";

const DATA_SIZE = 8n;

function u32(value) {
    return value >>> 0;
}

function hex(value) {
    return "0x" + u32(value).toString(16);
}

function loadPicModule(vm, filename) {
    const kernel = vm.kernel;
    const kernelExports = kernel.exports;
    const memory = kernel.memory;

    if (typeof kernelExports.kw_module_alloc !== "function" ||
        typeof kernelExports.kw_module_free !== "function") {
        throw new Error("Kernel allocation functions unavailable.");
    }

    const base = kernelExports.kw_module_alloc(DATA_SIZE);

    if (base === 0n) {
        throw new Error("Kernel allocation failed.");
    }

    if (base + DATA_SIZE > 0xffffffffn ||
        base + DATA_SIZE > BigInt(memory.buffer.byteLength)) {
        kernelExports.kw_module_free(base);
        throw new Error(`Invalid memory address: ${base}`);
    }

    try {
        const module = new WebAssembly.Module(
            fs.readFileSync(filename)
        );

        const instance = new WebAssembly.Instance(module, {
            env: {
                memory,
                __memory_base: new WebAssembly.Global(
                    { value: "i64", mutable: false }, base
                ),
                __memory_base32: new WebAssembly.Global(
                    { value: "i32", mutable: false }, Number(base)
                ),
            },
        });

        return {
            base,
            exports: instance.exports,
            destroy() {
                kernelExports.kw_module_free(base);
            },
        };
    } catch (error) {
        kernelExports.kw_module_free(base);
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

    console.log("A memory base:", A.base);
    console.log("A .data:", hex(A.exports.module_get_initialized()));
    console.log("A .bss:", hex(A.exports.module_get_bss()));

    console.log("\n2. Modify instance A");

    A.exports.module_set_initialized(0xaaaaaaaa);
    A.exports.module_set_bss(0xbbbbbbbb);

    console.log("A .data:", hex(A.exports.module_get_initialized()));
    console.log("A .bss:", hex(A.exports.module_get_bss()));

    console.log("\n3. Load instance B");

    B = loadPicModule(vm, "test_module_globals_pic32.wasm");

    console.log("B memory base:", B.base);
    console.log("B .data:", hex(B.exports.module_get_initialized()));
    console.log("B .bss:", hex(B.exports.module_get_bss()));

    console.log("\n4. Modify instance B");

    B.exports.module_set_initialized(0xcccccccc);
    B.exports.module_set_bss(0xdddddddd);

    console.log("\n5. Verify both instances");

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
        throw new Error("PIC instance memory isolation test FAILED.");
    }

    console.log("\nSUCCESS: independent PIC module memory passed.");

    A.destroy();
    B.destroy();
    A = undefined;
    B = undefined;

    console.log("Both module memory allocations freed.");

} catch (error) {
    console.error("TEST FAILED:", error);
    process.exitCode = 1;
} finally {
    if (vm) {
        // Avoid leaking allocations if the test fails.
        if (A) A.destroy();
        if (B) B.destroy();

        await vm.stop({ reason: "PIC module test complete" });
    }
}
