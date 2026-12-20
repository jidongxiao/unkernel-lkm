import fs from "node:fs";

function encodeULEB128(value)
{
    const bytes = [];

    do {
        let byte = value & 0x7f;
        value >>>= 7;

        if (value !== 0) {
            byte |= 0x80;
        }

        bytes.push(byte);
    } while (value !== 0);

    return Buffer.from(bytes);
}

const input = fs.readFileSync("libprovider32.so");
const module = new WebAssembly.Module(input);
const sections = WebAssembly.Module.customSections(module, "dylink.0");

if (sections.length !== 1) {
    throw new Error("Expected exactly one dylink.0 section.");
}

const metadata = Buffer.from(sections[0]);

if (metadata.length !== 6 ||
    metadata[0] !== 1 ||
    metadata[1] !== 4 ||
    metadata[4] !== 0 ||
    metadata[5] !== 0) {
    throw new Error("Unexpected provider metadata layout.");
}

// Change tableSize from 0 to 1.
metadata[4] = 1;

const name = Buffer.from("dylink.0");
const customPayload = Buffer.concat([
    encodeULEB128(name.length),
    name,
    metadata,
]);

const customSection = Buffer.concat([
    Buffer.from([0]),
    encodeULEB128(customPayload.length),
    customPayload,
]);

// Locate and replace the original custom section.
let offset = 8;
const outputSections = [];

while (offset < input.length) {
    const sectionStart = offset;
    const sectionId = input[offset++];

    let size = 0;
    let shift = 0;
    let byte;

    do {
        byte = input[offset++];
        size |= (byte & 0x7f) << shift;
        shift += 7;
    } while (byte & 0x80);

    const sectionEnd = offset + size;

    if (sectionEnd > input.length) {
        throw new Error("Invalid Wasm section length.");
    }

    const section = input.subarray(sectionStart, sectionEnd);

    if (sectionId === 0) {
        const nameLength = input[offset];
        const customName = input.toString(
            "utf8",
            offset + 1,
            offset + 1 + nameLength
        );

        if (customName === "dylink.0") {
            outputSections.push(customSection);
        } else {
            outputSections.push(section);
        }
    } else {
        outputSections.push(section);
    }

    offset = sectionEnd;
}

const output = Buffer.concat([
    input.subarray(0, 8),
    ...outputSections,
]);

fs.writeFileSync("libprovider_invalid_table.so", output);

console.log("Created libprovider_invalid_table.so");
