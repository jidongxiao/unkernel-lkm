function readULEB128(bytes, state) {
    let result = 0n;
    let shift = 0n;

    for (let i = 0; i < 10; i++) {
        if (state.offset >= bytes.length) {
            throw new Error("Unexpected end of ULEB128 value.");
        }

        const byte = bytes[state.offset++];

        if (i === 9 && (byte & 0xfe) !== 0) {
            throw new Error("ULEB128 value exceeds uint64.");
        }

        result |= BigInt(byte & 0x7f) << shift;

        if ((byte & 0x80) === 0) {
            return result;
        }

        shift += 7n;
    }

    throw new Error("ULEB128 value is too large.");
}

function readSafeNumber(bytes, state, description) {
    const value = readULEB128(bytes, state);

    if (value > BigInt(Number.MAX_SAFE_INTEGER)) {
        throw new Error(`${description} exceeds JavaScript's safe integer range.`);
    }

    return Number(value);
}

export function readWasmModuleMetadata(input) {
    const bytes = input instanceof Uint8Array
        ? input
        : new Uint8Array(input);

    const module = new WebAssembly.Module(bytes);

    const sections = WebAssembly.Module.customSections(
        module,
        "dylink.0"
    );

    if (sections.length !== 1) {
        throw new Error(
            `Expected one dylink.0 section; found ${sections.length}.`
        );
    }

    const data = new Uint8Array(sections[0]);
    const state = { offset: 0 };

    let memorySize;
    let memoryAlignment;
    let tableSize;
    let tableAlignment;
    let foundMemoryInfo = false;

    while (state.offset < data.length) {
        const subsectionId = data[state.offset++];

        const subsectionSize = readSafeNumber(
            data,
            state,
            "dylink.0 subsection size"
        );

        const subsectionEnd = state.offset + subsectionSize;

        if (subsectionEnd > data.length) {
            throw new Error("Invalid dylink.0 subsection size.");
        }

        if (subsectionId === 1) {
            if (foundMemoryInfo) {
                throw new Error(
                    "Duplicate dylink.0 memory/table info subsection."
                );
            }

            foundMemoryInfo = true;

            const subsection = data.subarray(
                state.offset,
                subsectionEnd
            );

            const s = { offset: 0 };

            memorySize = readULEB128(subsection, s);
            memoryAlignment = readULEB128(subsection, s);
            tableSize = readULEB128(subsection, s);
            tableAlignment = readULEB128(subsection, s);

            if (s.offset !== subsection.length) {
                throw new Error(
                    "Unexpected extra bytes in dylink.0 memory/table info."
                );
            }

            if (memorySize > 0xffffffffn) {
                throw new Error(
                    "Module memory size exceeds the memory32 address range."
                );
            }

            if (memoryAlignment > 32n) {
                throw new Error(
                    "Module memory alignment exceeds the supported range."
                );
            }

            if (tableAlignment > 32n) {
                throw new Error(
                    "Module table alignment exceeds the supported range."
                );
            }

            if (tableSize > BigInt(Number.MAX_SAFE_INTEGER)) {
                throw new Error(
                    "Module table size exceeds JavaScript's safe integer range."
                );
            }
        }

        state.offset = subsectionEnd;
    }

    if (!foundMemoryInfo) {
        throw new Error(
            "Missing dylink.0 memory/table info subsection."
        );
    }

    return {
        memorySize,
        memoryAlignment,
        tableSize,
        tableAlignment,
        memoryAlignmentBytes: 1n << memoryAlignment,
        tableAlignmentEntries: 1n << tableAlignment,
    };
}
