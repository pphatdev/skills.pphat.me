/**
 * A minimal ZIP reader for importing a skill from a .zip in the browser, no dependency:
 * stored and deflate entries (DecompressionStream "deflate-raw"), UTF-8 or CP437 names.
 * Encrypted entries, ZIP64 and other methods are refused with a readable error.
 */

/** Uncompressed bytes read from one archive, in all. Stops a zip bomb filling the tab. */
export const UNZIP_TOTAL_MAX = 25_000_000;
/** Entries listed in one archive. */
export const UNZIP_ENTRIES_MAX = 5_000;

export type UnzipEntry = { path: string; size: number; data: () => Promise<Uint8Array<ArrayBuffer>> };

const EOCD_SIG = 0x06054b50;
const CEN_SIG = 0x02014b50;
const LOC_SIG = 0x04034b50;

export const isZip = (b: Uint8Array) => b.length >= 4 && b[0] === 0x50 && b[1] === 0x4b && (b[2] === 0x03 || b[2] === 0x05) && (b[3] === 0x04 || b[3] === 0x06);

async function inflateRaw(src: Uint8Array<ArrayBuffer>, expected: number): Promise<Uint8Array<ArrayBuffer>> {
    const reader = new Blob([src]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
    const out = new Uint8Array(expected);
    let n = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (n + value.length > expected) {
            await reader.cancel();
            throw new Error("A file in the .zip is bigger than the archive says.");
        }
        out.set(value, n);
        n += value.length;
    }
    if (n !== expected) throw new Error("A file in the .zip is damaged.");
    return out;
}

/**
 * The files (not folders) of a .zip, each read on demand. Names that would leave the
 * archive (`..`, absolute paths) are dropped. Throws an Error with a readable message.
 */
export function unzip(buf: Uint8Array<ArrayBuffer>): UnzipEntry[] {
    const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    // End of central directory: in the last 22 + 65535 (comment) bytes.
    let eocd = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 0xffff); i--) {
        if (view.getUint32(i, true) === EOCD_SIG) {
            eocd = i;
            break;
        }
    }
    if (eocd < 0) throw new Error("That isn't a .zip file, or it's damaged.");
    const count = view.getUint16(eocd + 10, true);
    let p = view.getUint32(eocd + 16, true);
    if (count === 0xffff || p === 0xffffffff) throw new Error("ZIP64 archives aren't supported. Zip just the skill folder.");
    if (count > UNZIP_ENTRIES_MAX) throw new Error(`That .zip lists ${count} files; at most ${UNZIP_ENTRIES_MAX} can be read. Zip just the skill folder.`);

    const utf8 = new TextDecoder("utf-8");
    const latin = new TextDecoder("latin1"); // close enough to CP437 for file names
    const entries: UnzipEntry[] = [];
    let total = 0;
    for (let i = 0; i < count; i++) {
        if (p + 46 > buf.length || view.getUint32(p, true) !== CEN_SIG) throw new Error("The .zip's file list is damaged.");
        const flags = view.getUint16(p + 8, true);
        const method = view.getUint16(p + 10, true);
        const csize = view.getUint32(p + 20, true);
        const size = view.getUint32(p + 24, true);
        const nameLen = view.getUint16(p + 28, true);
        const extraLen = view.getUint16(p + 30, true);
        const commentLen = view.getUint16(p + 32, true);
        const local = view.getUint32(p + 42, true);
        const raw = buf.subarray(p + 46, p + 46 + nameLen);
        const name = (flags & 0x0800 ? utf8 : latin).decode(raw).replace(/\\/g, "/");
        p += 46 + nameLen + extraLen + commentLen;

        if (name.endsWith("/")) continue; // a folder
        const parts = name.split("/");
        if (name.startsWith("/") || parts.some(s => s === ".." || s === "") || /^[a-z]:/i.test(name)) continue;
        if (flags & 0x1) throw new Error("Encrypted .zip files can't be read.");
        if (method !== 0 && method !== 8) throw new Error(`"${name}" uses a compression method that can't be read here. Re-zip it with the usual settings.`);
        if (csize === 0xffffffff || size === 0xffffffff) throw new Error("ZIP64 archives aren't supported. Zip just the skill folder.");

        entries.push({
            path: name,
            size,
            data: async () => {
                if (local + 30 > buf.length || view.getUint32(local, true) !== LOC_SIG) throw new Error(`"${name}" in the .zip is damaged.`);
                const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
                if (start + csize > buf.length) throw new Error(`"${name}" in the .zip is cut short.`);
                const src = buf.slice(start, start + csize);
                if (method === 0) {
                    if (csize !== size) throw new Error(`"${name}" in the .zip is damaged.`);
                    return src;
                }
                if ((total += size) > UNZIP_TOTAL_MAX) throw new Error("That .zip unpacks to more than 25 MB. Zip just the skill folder.");
                return inflateRaw(src, size);
            },
        });
    }
    return entries;
}
