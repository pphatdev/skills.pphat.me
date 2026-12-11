import { SKIPPED_DIRS } from "./skill-draft";

/**
 * Reading a folder from the device without `<input webkitdirectory>`, whose Chromium
 * prompt says "Upload N files to this site?": a dropped folder (no prompt at all) or
 * showDirectoryPicker (a "view files" prompt; Chrome and Edge, not Brave or Firefox).
 * `.git` and `node_modules` aren't walked, so a big repo stays quick.
 */

/** Files read from one folder, at most. */
export const FOLDER_FILES_MAX = 5_000;

type DirHandle = {
    kind: "directory";
    name: string;
    values(): AsyncIterable<DirHandle | FileHandle>;
};
type FileHandle = { kind: "file"; name: string; getFile(): Promise<File> };
type PickerWindow = Window & { showDirectoryPicker?: (opts?: { mode?: "read"; id?: string }) => Promise<DirHandle> };

export const canPickDirectory = () => typeof window !== "undefined" && typeof (window as PickerWindow).showDirectoryPicker === "function";

function tooMany(): never {
    throw new Error(`That folder has more than ${FOLDER_FILES_MAX.toLocaleString()} files. Pick the skill folder itself.`);
}

/** Pick a folder with showDirectoryPicker; null when the person cancels. */
export async function pickDirectory(): Promise<{ root: string; files: [string, File][] } | null> {
    let dir: DirHandle;
    try {
        dir = await (window as PickerWindow).showDirectoryPicker!({ mode: "read", id: "skill-folder" });
    } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return null;
        throw err;
    }
    const files: [string, File][] = [];
    const walk = async (d: DirHandle, prefix: string) => {
        for await (const h of d.values()) {
            if (h.kind === "directory") {
                if (!SKIPPED_DIRS.has(h.name)) await walk(h, `${prefix}${h.name}/`);
            } else {
                if (files.length >= FOLDER_FILES_MAX) tooMany();
                files.push([`${prefix}${h.name}`, await h.getFile()]);
            }
        }
    };
    await walk(dir, "");
    return { root: dir.name, files };
}

/** What was dropped on the import box. */
export type Dropped = { kind: "folder"; root: string; files: [string, File][] } | { kind: "file"; file: File } | null;

const readEntries = (reader: FileSystemDirectoryReader) => new Promise<FileSystemEntry[]>((res, rej) => reader.readEntries(res, rej));
const entryFile = (entry: FileSystemFileEntry) => new Promise<File>((res, rej) => entry.file(res, rej));

/**
 * The first folder (walked) or file in a drop. Read the DataTransfer synchronously in the
 * drop handler: its items are gone once the handler returns.
 */
export function droppedEntry(dt: DataTransfer): (() => Promise<Dropped>) | null {
    const item = [...dt.items].find(i => i.kind === "file");
    const entry = item?.webkitGetAsEntry?.() ?? null;
    const file = item?.getAsFile() ?? null;
    if (!entry && !file) return null;
    return async () => {
        if (!entry || entry.isFile) return file ? { kind: "file", file } : null;
        const files: [string, File][] = [];
        const walk = async (dir: FileSystemDirectoryEntry, prefix: string) => {
            const reader = dir.createReader();
            // readEntries hands back at most ~100 entries a call: read until it's empty.
            for (let batch = await readEntries(reader); batch.length; batch = await readEntries(reader)) {
                for (const e of batch) {
                    if (e.isDirectory) {
                        if (!SKIPPED_DIRS.has(e.name)) await walk(e as FileSystemDirectoryEntry, `${prefix}${e.name}/`);
                    } else {
                        if (files.length >= FOLDER_FILES_MAX) tooMany();
                        files.push([`${prefix}${e.name}`, await entryFile(e as FileSystemFileEntry)]);
                    }
                }
            }
        };
        await walk(entry as FileSystemDirectoryEntry, "");
        return { kind: "folder", root: entry.name, files };
    };
}
