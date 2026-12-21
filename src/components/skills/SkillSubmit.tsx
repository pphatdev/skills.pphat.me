"use client";

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Brackets } from "../Brackets";
import { CopyButton, CopyCommand } from "../CopyCommand";
import { CLI, SETUP_CMD } from "@/lib/install";
import { FolderNotice, folderNoticeSeen } from "./FolderNotice";
import { canPickDirectory, droppedEntry, pickDirectory } from "@/lib/local-files";
import { SKILLS_REPO, parseFrontmatter } from "@/lib/skills";
import { makeZip } from "@/lib/zip";
import {
    CATEGORY_OPTIONS,
    DESCRIPTION_MAX,
    EMPTY_DRAFT,
    URL_MAX,
    bulkFiles,
    bulkRows,
    fromSkillMd,
    API_BUNDLE_MAX,
    IMPORT_MAX,
    SUBMISSIONS_URL,
    importIssueUrl,
    localBundleFiles,
    localFiles,
    newIssueBlankUrl,
    newIssueBundleUrl,
    newIssueUrl,
    parseImportInput,
    scanLocalEntries,
    scanLocalFolder,
    scanRepo,
    scanUrl,
    scanZip,
    skillFilePath,
    titleFromName,
    toSkillMd,
    validate,
    type BulkRow,
    type FoundSkill,
    type LocalScan,
    type LocalSource,
    type ScanResult,
    type SkillDraft,
} from "@/lib/skill-draft";

const STORAGE_KEY = "skills.pphat.me:draft";

/** What happens after the issue is opened (the bot and labels in pphatdev/skills). */
const REVIEW_STEPS: [string, string][] = [
    ["submission", "You open the issue; it's labelled submission."],
    ["bot check", "A bot validates the skill and labels it validated or need-fix. Edit the issue to re-run it."],
    ["review", "A maintainer reads it: approved, need-fix or rejected."],
    ["published", "On approval the bot commits the skill, credits you as author and the site rebuilds."],
];

const LABEL = "flex items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-widest text-muted-foreground";
const INPUT =
    "w-full bg-background border border-border px-3 py-2.5 font-mono text-sm text-foreground placeholder:text-muted-foreground/50 outline-none focus:border-foreground/40 transition-colors";
const GHOST_BTN = "h-11 px-4 border border-border font-mono text-[11px] uppercase tracking-widest text-muted-foreground hover:text-foreground hover:bg-muted/40 cursor-pointer";

/** One numbered field row: `[01] label` over the control, with an optional hint and error. */
function Field({ n, label, hint, error, aside, children }: { n: number; label: string; hint?: string; error?: string; aside?: React.ReactNode; children: React.ReactNode }) {
    return (
        <div className="flex flex-col gap-2">
            <div className={LABEL}>
                <span>
                    <span className="tabular-nums text-muted-foreground/50">[{String(n).padStart(2, "0")}]</span> {label}
                </span>
                {aside}
            </div>
            {children}
            {error ? <p className="font-mono text-[11px] text-red-400">{error}</p> : hint ? <p className="text-xs text-muted-foreground/70 leading-relaxed">{hint}</p> : null}
        </div>
    );
}

/** Where an imported skill came from. */
type Source = {
    owner: string;
    repo: string;
    branch: string;
    /** Path of the SKILL.md, and its folder ("" at the repo root). */
    path: string;
    dir: string;
    files: number;
    name: string;
    /** The SKILL.md as the form rebuilt it on import, to tell whether it has been edited. */
    original: string;
};

type ScanState =
    | { status: "idle" }
    | { status: "loading" }
    | { status: "error"; error: string }
    | { status: "done"; scan: ScanResult }
    | { status: "local"; scan: LocalScan };

/**
 * The GitHub sign-in behind /api/github/* (Cloudflare Pages Functions). `available` is
 * false where they don't run (next dev, a plain static host) or aren't configured.
 * Re-checks when the sign-in window reports back through localStorage.
 */
function useGitHubSession() {
    const [state, setState] = useState<{ available: boolean; login: string | null }>({ available: false, login: null });
    const [tick, setTick] = useState(0);
    useEffect(() => {
        let live = true;
        fetch("/api/github/me", { cache: "no-store" })
            .then(r => (r.ok && r.headers.get("Content-Type")?.includes("application/json") ? r.json() : { available: false, login: null }))
            .then((s: { available?: boolean; login?: string | null }) => live && setState({ available: !!s.available, login: s.login ?? null }))
            .catch(() => live && setState({ available: false, login: null }));
        return () => {
            live = false;
        };
    }, [tick]);
    useEffect(() => {
        const onStorage = (e: StorageEvent) => e.key === "skills.pphat.me:gh-signed-in" && setTick(t => t + 1);
        window.addEventListener("storage", onStorage);
        return () => window.removeEventListener("storage", onStorage);
    }, []);
    const refresh = () => setTick(t => t + 1);
    const signOut = () => {
        fetch("/api/github/logout", { method: "POST" }).finally(refresh);
    };
    return { ...state, refresh, signOut };
}

/** A packed skill-bundle link, for the skill state named by `key`. */
type Bundle =
    | { key: string; url: string; field: string; rawBytes: number; packedBytes: number; files: number; left: { path: string; why: "path" }[] }
    | { key: string; error: true };

const kb = (n: number) => `${(n / 1024).toFixed(1)} KB`;

/** A skill read in the browser (a device folder, a .zip, a link): the scan it came from and which skill. */
type Local = { scan: LocalScan; found: FoundSkill; original: string };

/** Save a Blob as a file. */
function saveBlob(blob: Blob, filename: string) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/**
 * Import all: every scanned skill as a checklist with its status, a submit link per skill,
 * and one [Import] issue for every ticked folder. The bot in pphatdev/skills copies the
 * folders (every file) once a maintainer approves. A zip of them is there as a backup.
 */
function BulkImport({ scan, taken, onEdit, onClose }: { scan: ScanResult; taken: string[]; onEdit: (f: FoundSkill) => void; onClose: () => void }) {
    const rows = useMemo(() => bulkRows(scan, taken), [scan, taken]);
    const [picked, setPicked] = useState<Set<string>>(() => new Set(rows.filter(r => !r.issues.length).map(r => r.found.path)));
    const [zip, setZip] = useState<{ status: "idle" | "busy" | "done" | "error"; done?: number; total?: number; error?: string }>({ status: "idle" });

    const chosen = rows.filter(r => picked.has(r.found.path));
    const ready = rows.filter(r => !r.issues.length);
    const allOn = ready.length > 0 && ready.every(r => picked.has(r.found.path));
    const toggle = (path: string) =>
        setPicked(prev => {
            const next = new Set(prev);
            if (next.has(path)) next.delete(path);
            else next.add(path);
            return next;
        });
    const toggleAll = () => setPicked(allOn ? new Set() : new Set(ready.map(r => r.found.path)));
    const repo = `${scan.ref.owner}/${scan.ref.repo}`;
    const issueFor = (dirs: string[]) => importIssueUrl(scan.ref.owner, scan.ref.repo, scan.ref.branch, dirs);
    const tooMany = chosen.length > IMPORT_MAX;
    const canSubmit = chosen.length > 0 && !tooMany;
    const installAll = `${CLI.npm} add skill ${repo}`;
    const fileCount = chosen.reduce((n, r) => n + r.found.files, 0);

    const download = async () => {
        setZip({ status: "busy", done: 0, total: fileCount });
        try {
            const files = await bulkFiles(scan, chosen, (done, total) => setZip({ status: "busy", done, total }));
            saveBlob(makeZip(files), `${scan.ref.repo}-skills.zip`);
            setZip({ status: "done", done: files.length, total: files.length });
        } catch {
            setZip({ status: "error", error: "Couldn't read every file from GitHub. Try again." });
        }
    };

    const status = (r: BulkRow) => {
        if (!r.issues.length) return <span className="text-primary">ready</span>;
        const name = r.issues.find(i => i.field === "name");
        if (name?.message.includes("already exists")) return <span className="text-muted-foreground">in catalog</span>;
        return <span className="text-red-400" title={r.issues.map(i => i.message).join(" ")}>{name ? "bad name" : r.issues[0].field === "description" ? "no description" : "empty"}</span>;
    };

    return (
        <div className="border-t border-border">
            <div className="flex items-center gap-3 px-4 h-10 border-b border-border text-[10px] uppercase tracking-widest text-muted-foreground">
                <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={allOn} onChange={toggleAll} disabled={!ready.length} className="accent-primary" />
                    all ready
                </label>
                <span className="tabular-nums">
                    {chosen.length} of {rows.length} picked · {fileCount} files
                </span>
                <button type="button" onClick={onClose} className="ml-auto hover:text-foreground cursor-pointer">
                    ← back to list
                </button>
            </div>

            <ul className="max-h-80 overflow-auto divide-y divide-border">
                {rows.map(r => {
                    const canPr = !r.issues.length;
                    const url = issueFor([r.found.dir || "/"]);
                    return (
                        <li key={r.found.path} className="flex items-center gap-3 px-4 py-2.5 text-xs">
                            <input type="checkbox" checked={picked.has(r.found.path)} onChange={() => toggle(r.found.path)} disabled={!!r.issues.length} aria-label={`Include ${r.draft.name}`} className="accent-primary shrink-0" />
                            <span className="min-w-0 flex-1 flex items-baseline gap-3">
                                <span className="text-foreground font-bold truncate">{r.draft.name || r.found.folder}</span>
                                <span className="hidden sm:inline text-[10px] text-muted-foreground/60 truncate">{r.found.dir || "/"}</span>
                            </span>
                            <span className="shrink-0 text-[10px] uppercase tracking-widest w-24 text-right">{status(r)}</span>
                            <span className="hidden sm:block shrink-0 w-14 text-right text-[10px] text-muted-foreground tabular-nums">{r.found.files} file{r.found.files === 1 ? "" : "s"}</span>
                            <button type="button" onClick={() => onEdit(r.found)} className="shrink-0 h-7 px-2 border border-border text-[10px] uppercase tracking-widest text-muted-foreground hover:text-foreground cursor-pointer">
                                edit
                            </button>
                            <a
                                href={canPr ? url : undefined}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-disabled={!canPr}
                                className={`shrink-0 h-7 px-2 flex items-center border border-border text-[10px] uppercase tracking-widest ${canPr ? "text-foreground hover:bg-foreground hover:text-background cursor-pointer" : "text-muted-foreground/40 cursor-not-allowed"}`}
                            >
                                submit ↗
                            </a>
                        </li>
                    );
                })}
            </ul>

            <div className="flex flex-col gap-3 p-4 border-t border-border">
                <div className="flex flex-wrap items-stretch gap-2">
                    <a
                        href={canSubmit ? issueFor(chosen.map(r => r.found.dir || "/")) : undefined}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-disabled={!canSubmit}
                        className={`flex-2 min-w-56 h-10 px-4 flex items-center justify-center text-[11px] uppercase tracking-widest font-bold transition-colors ${
                            canSubmit ? "bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer" : "bg-muted text-muted-foreground cursor-not-allowed"
                        }`}
                    >
                        submit {chosen.length} skill{chosen.length === 1 ? "" : "s"} for review ↗
                    </a>
                    <button
                        type="button"
                        onClick={download}
                        disabled={!chosen.length || zip.status === "busy"}
                        className="flex-1 min-w-40 h-10 px-4 border border-border text-[11px] uppercase tracking-widest text-muted-foreground hover:text-foreground hover:bg-muted/40 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                        {zip.status === "busy" ? `packing ${zip.done}/${zip.total}…` : "download .zip"}
                    </button>
                </div>
                {zip.status === "error" && <p className="text-[11px] text-red-400">{zip.error}</p>}
                <p className="text-xs text-muted-foreground leading-relaxed font-sans">
                    {tooMany ? (
                        <>
                            One issue imports at most {IMPORT_MAX} skills. Untick {chosen.length - IMPORT_MAX}, or send them in batches.
                        </>
                    ) : (
                        <>
                            Opens an <code className="font-mono">[Import]: {repo}</code> issue in <code className="font-mono">{SKILLS_REPO}</code> listing the ticked folders. A bot checks every skill and labels the issue{" "}
                            <code className="font-mono">validated</code> or <code className="font-mono">need-fix</code>; once a maintainer approves, it copies the folders, every file included, from the commit it checked.
                        </>
                    )}
                </p>
                <div className="flex flex-col gap-2 pt-3 border-t border-dashed border-border">
                    <span className={LABEL}>or install them all from your repo today</span>
                    <CopyCommand setup={SETUP_CMD.npm} command={installAll} />
                </div>
            </div>
        </div>
    );
}

/**
 * Import an existing skill: paste `owner/repo` (or a GitHub link to a folder or a
 * SKILL.md), a link to a SKILL.md or .zip anywhere, or pick a folder or .zip from the
 * device. List the skills found and load one into the form. Local files stay in the browser.
 */
function ImportPanel({
    taken,
    onImport,
    onImportLocal,
}: {
    taken: string[];
    onImport: (f: FoundSkill, scan: ScanResult) => void;
    onImportLocal: (f: FoundSkill, scan: LocalScan) => void;
}) {
    const [input, setInput] = useState("");
    const [state, setState] = useState<ScanState>({ status: "idle" });
    const [bulk, setBulk] = useState(false);
    const folderInput = useRef<HTMLInputElement>(null);
    const zipInput = useRef<HTMLInputElement>(null);
    const mdInput = useRef<HTMLInputElement>(null);
    const [notice, setNotice] = useState(false);
    const [dragging, setDragging] = useState(false);

    const showLocal = (scan: LocalScan) =>
        setState(scan.skills.length ? { status: "local", scan } : { status: "error", error: `No SKILL.md found in ${scan.root || (scan.source.kind === "zip" ? "that .zip" : "that folder")}.` });

    /**
     * Read something from the device: null from `work` means the person cancelled. A lone
     * SKILL.md (nothing else to choose from) goes straight into the form.
     */
    const load = async (work: () => Promise<LocalScan | null>, fallback: string) => {
        setState({ status: "loading" });
        setBulk(false);
        try {
            const scan = await work();
            if (!scan) return setState({ status: "idle" });
            showLocal(scan);
            if (scan.files.size === 1 && scan.skills.length === 1) onImportLocal(scan.skills[0], scan);
        } catch (err) {
            setState({ status: "error", error: err instanceof Error && err.message ? err.message : fallback });
        }
    };

    const readZip = async (file: File) => scanZip(new Uint8Array(await file.arrayBuffer()), file.name, { kind: "zip", label: "from .zip" });

    /** A lone SKILL.md (or any .md): its folder is named after its frontmatter name or the file. */
    const readMd = async (file: File, source?: LocalSource) => {
        const stem = file.name.replace(/\.(md|markdown)$/i, "");
        const root = parseFrontmatter(await file.text()).name || (/^SKILL$/i.test(stem) ? "skill" : stem);
        return scanLocalEntries(root, [["SKILL.md", file]], source);
    };

    // Pasted SKILL.md text (several lines, opening with frontmatter or a heading) loads
    // into the form; the one-line input would otherwise squash it. A link still pastes as text.
    const onPaste = (e: React.ClipboardEvent) => {
        const text = e.clipboardData.getData("text/plain");
        if (!/\n/.test(text.trim()) || !/^\s*(---\r?\n|#\s)/.test(text)) return;
        e.preventDefault();
        const file = new File([text], "SKILL.md", { type: "text/markdown" });
        load(() => readMd(file, { kind: "paste", label: "pasted" }), "Couldn't read the pasted SKILL.md.");
    };
    const isMd = (file: File) => /\.(md|markdown)$/i.test(file.name) || file.type === "text/markdown";

    // showDirectoryPicker asks to "view" files; the input's prompt says "upload", so that
    // one gets the FolderNotice first.
    const chooseFolder = () => {
        if (canPickDirectory())
            return load(async () => {
                const picked = await pickDirectory();
                return picked && scanLocalEntries(picked.root, picked.files);
            }, "Couldn't read that folder. Try picking it again.");
        if (folderNoticeSeen()) folderInput.current?.click();
        else setNotice(true);
    };

    const pickFolder = (e: React.ChangeEvent<HTMLInputElement>) => {
        const picked = [...(e.target.files ?? [])];
        e.target.value = ""; // picking the same folder again still fires a change
        if (picked.length) load(() => scanLocalFolder(picked), "Couldn't read that folder. Try picking it again.");
    };

    const pickZip = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (file) load(() => readZip(file), "Couldn't read that .zip.");
    };

    const pickMd = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        if (!isMd(file)) return setState({ status: "error", error: "Pick a SKILL.md (a Markdown file)." });
        load(() => readMd(file), "Couldn't read that SKILL.md.");
    };

    // A dropped folder is read with no browser prompt at all.
    const onDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setDragging(false);
        const read = droppedEntry(e.dataTransfer); // the items are gone once this handler returns
        if (!read) return;
        load(async () => {
            const got = await read();
            if (!got) return null;
            if (got.kind === "folder") return scanLocalEntries(got.root, got.files);
            const { file } = got;
            if (/\.zip$/i.test(file.name) || file.type.includes("zip")) return readZip(file);
            if (isMd(file)) return readMd(file);
            throw new Error("Drop a skill folder, a .zip or a SKILL.md.");
        }, "Couldn't read what was dropped. Try the folder, zip or skill.md button.");
    };
    const dragProps = {
        onDragOver: (e: React.DragEvent) => {
            if (!e.dataTransfer.types.includes("Files")) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = "copy";
            if (!dragging) setDragging(true);
        },
        onDragLeave: (e: React.DragEvent) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
        },
        onDrop,
    };

    const run = async (e: React.FormEvent) => {
        e.preventDefault();
        const target = parseImportInput(input);
        if (!target) return setState({ status: "error", error: "Use owner/repo, a GitHub or GitLab link, or a link to a SKILL.md or .zip." });
        setState({ status: "loading" });
        setBulk(false);
        if (target.kind === "url") {
            try {
                return showLocal(await scanUrl(target.url));
            } catch (err) {
                return setState({ status: "error", error: err instanceof Error ? err.message : "Couldn't read that link." });
            }
        }
        const ref = target.ref;
        try {
            const scan = await scanRepo(ref);
            setState(scan.skills.length ? { status: "done", scan } : { status: "error", error: `No SKILL.md found in ${ref.owner}/${ref.repo}${ref.path ? `/${ref.path}` : ""}.` });
        } catch (err) {
            setState({ status: "error", error: err instanceof Error ? err.message : "Couldn't reach GitHub." });
        }
    };

    return (
        <section aria-label="Import from your repo" className="relative border border-border bg-card/40 font-mono" onPaste={onPaste} {...dragProps}>
            <Brackets size={10} inset={-1} />
            {dragging && (
                <div aria-hidden className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-1 border-2 border-dashed border-primary bg-background/85 backdrop-blur-sm">
                    <span className="text-sm font-bold text-foreground">drop to import</span>
                    <span className="text-[11px] text-muted-foreground">a skill folder, a .zip or a SKILL.md · read in this tab, nothing uploaded</span>
                </div>
            )}
            <form onSubmit={run} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-1.5 pl-4 pr-1.5 border-b border-border text-sm">
                <div className="flex flex-1 basis-56 min-w-0 items-center gap-3 h-9">
                    <span className="shrink-0 text-muted-foreground select-none">$ import</span>
                    <input
                        value={input}
                        onChange={e => setInput(e.target.value)}
                        placeholder="owner/repo, a link to a SKILL.md or .zip, or paste SKILL.md text"
                        aria-label="Repository or link"
                        spellCheck={false}
                        autoComplete="off"
                        className="flex-1 min-w-0 bg-transparent outline-none text-foreground placeholder:text-muted-foreground/50"
                    />
                </div>
                <div className="flex flex-wrap justify-end items-center gap-3 ml-auto">
                    <button
                        type="submit"
                        disabled={!input.trim() || state.status === "loading"}
                        className="h-9 px-4 bg-foreground text-background text-[11px] uppercase tracking-widest font-bold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                        {state.status === "loading" ? "scanning…" : "scan"}
                    </button>
                    <button
                        type="button"
                        onClick={chooseFolder}
                        disabled={state.status === "loading"}
                        title="Pick a skill folder from this device"
                        className="h-9 px-3 border border-border text-[11px] uppercase tracking-widest text-muted-foreground hover:text-foreground hover:bg-muted/40 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                        folder
                    </button>
                    <button
                        type="button"
                        onClick={() => zipInput.current?.click()}
                        disabled={state.status === "loading"}
                        title="Pick a .zip of a skill folder (or a repo) from this device"
                        className="h-9 px-3 border border-border text-[11px] uppercase tracking-widest text-muted-foreground hover:text-foreground hover:bg-muted/40 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                        zip
                    </button>
                    <button
                        type="button"
                        onClick={() => mdInput.current?.click()}
                        disabled={state.status === "loading"}
                        title="Pick a SKILL.md from this device and load it into the form"
                        className="h-9 px-3 border border-border text-[11px] uppercase tracking-widest text-muted-foreground hover:text-foreground hover:bg-muted/40 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                        skill.md
                    </button>
                </div>
                <input ref={mdInput} type="file" accept=".md,.markdown,text/markdown" hidden onChange={pickMd} aria-label="SKILL.md on this device" />
                <input ref={zipInput} type="file" accept=".zip,application/zip,application/x-zip-compressed" hidden onChange={pickZip} aria-label="Skill .zip on this device" />
                <input
                    ref={el => {
                        folderInput.current = el;
                        if (el) el.webkitdirectory = true; // not a typed JSX prop
                    }}
                    type="file"
                    multiple
                    hidden
                    onChange={pickFolder}
                    aria-label="Skill folder on this device"
                />
            </form>
            <FolderNotice
                open={notice}
                onClose={() => setNotice(false)}
                onContinue={() => {
                    setNotice(false);
                    folderInput.current?.click();
                }}
            />

            {state.status === "idle" && (
                <p className="px-4 py-3 text-xs text-muted-foreground leading-relaxed font-sans">
                    Already wrote a skill? Point at your public repo, paste a link to a <code className="font-mono">SKILL.md</code> or a <code className="font-mono">.zip</code> (GitHub, GitLab or any site), paste the text of a <code className="font-mono">SKILL.md</code>, or drop a folder, a <span className="font-mono">.zip</span> or a <span className="font-mono">SKILL.md</span> here (or use <span className="font-mono">folder</span> / <span className="font-mono">zip</span> / <span className="font-mono">skill.md</span>), then choose a skill to load into the form below. Local files are read in your browser and never uploaded.
                </p>
            )}
            {state.status === "loading" && <p className="px-4 py-3 text-[11px] text-muted-foreground animate-pulse">reading the files…</p>}
            {state.status === "error" && <p className="px-4 py-3 text-[11px] text-red-400">{state.error}</p>}
            {state.status === "done" && (
                <div>
                    <div className="flex items-center justify-between gap-3 px-4 h-9 border-b border-border text-[10px] uppercase tracking-widest text-muted-foreground">
                        <span className="truncate normal-case tracking-normal">
                            {state.scan.ref.owner}/{state.scan.ref.repo} <span className="text-muted-foreground/50">@ {state.scan.ref.branch}</span>
                        </span>
                        <span className="shrink-0 flex items-center gap-3 tabular-nums">
                            <span>
                                {state.scan.skills.length} skill{state.scan.skills.length === 1 ? "" : "s"}
                                {state.scan.truncated && " · partial"}
                            </span>
                            {state.scan.skills.length > 1 && !bulk && (
                                <button type="button" onClick={() => setBulk(true)} className="h-6 px-2 bg-foreground text-background font-bold cursor-pointer">
                                    import all →
                                </button>
                            )}
                        </span>
                    </div>
                    {bulk ? (
                        <BulkImport scan={state.scan} taken={taken} onEdit={f => onImport(f, state.scan)} onClose={() => setBulk(false)} />
                    ) : (
                    <SkillList skills={state.scan.skills} onUse={f => onImport(f, state.scan)} />
                    )}
                </div>
            )}
            {state.status === "local" && (
                <div>
                    <div className="flex items-center justify-between gap-3 px-4 h-9 border-b border-border text-[10px] uppercase tracking-widest text-muted-foreground">
                        <span className="truncate normal-case tracking-normal">
                            {state.scan.root}/ <span className="text-muted-foreground/50">{state.scan.source.label}</span>
                        </span>
                        <span className="shrink-0 tabular-nums">
                            {state.scan.skills.length} skill{state.scan.skills.length === 1 ? "" : "s"}
                        </span>
                    </div>
                    <SkillList skills={state.scan.skills} onUse={f => onImportLocal(f, state.scan)} />
                </div>
            )}
        </section>
    );
}

/** The skills found by a scan, each with a button to load it into the form. */
function SkillList({ skills, onUse }: { skills: FoundSkill[]; onUse: (f: FoundSkill) => void }) {
    return (
        <ul className="max-h-72 overflow-auto divide-y divide-border">
            {skills.map(f => (
                <li key={f.path} className="flex items-center gap-4 px-4 py-3">
                    <div className="min-w-0 flex-1 flex flex-col gap-1">
                        <span className="flex items-baseline gap-3 min-w-0">
                            <span className="text-sm text-foreground font-bold truncate">{f.name}</span>
                            <span className="text-[10px] text-muted-foreground/60 truncate">{f.path}</span>
                        </span>
                        {f.description && <span className="text-xs text-muted-foreground font-sans line-clamp-1">{f.description}</span>}
                    </div>
                    <span className="hidden sm:block shrink-0 text-[10px] uppercase tracking-widest text-muted-foreground tabular-nums">
                        {f.files} file{f.files === 1 ? "" : "s"}
                    </span>
                    <button
                        type="button"
                        onClick={() => onUse(f)}
                        className="shrink-0 h-8 px-3 border border-border text-[11px] uppercase tracking-widest text-foreground hover:bg-foreground hover:text-background transition-colors cursor-pointer"
                    >
                        use →
                    </button>
                </li>
            ))}
        </ul>
    );
}

/**
 * Submit a skill: import one from your repo or write it in the form, preview the
 * SKILL.md live, and open a prefilled submission issue in pphatdev/skills ([New] or
 * [Import]). A bot there validates it, a maintainer reviews it and the bot publishes it.
 * Static-export friendly: nothing is sent anywhere until the user confirms on GitHub.
 * The draft is kept in localStorage so a reload doesn't lose it.
 */
export default function SkillSubmit({ taken }: { taken: string[] }) {
    // The static HTML has the empty form; once hydrated, remount with the saved draft.
    const hydrated = useSyncExternalStore(noop, () => true, () => false);
    return <Editor key={hydrated ? "client" : "server"} initial={hydrated ? loadDraft() : EMPTY_DRAFT} persist={hydrated} taken={taken} />;
}

const noop = () => () => {};

function loadDraft(): SkillDraft {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        return saved ? { ...EMPTY_DRAFT, ...(JSON.parse(saved) as Partial<SkillDraft>) } : EMPTY_DRAFT;
    } catch {
        return EMPTY_DRAFT; // a bad or blocked store
    }
}

function Editor({ initial, persist, taken }: { initial: SkillDraft; persist: boolean; taken: string[] }) {
    const [d, setD] = useState<SkillDraft>(initial);
    const [touched, setTouched] = useState(false);
    const [source, setSource] = useState<Source | null>(null);
    const [local, setLocal] = useState<Local | null>(null);
    const [localZip, setLocalZip] = useState<"idle" | "busy" | "error">("idle");
    const gh = useGitHubSession();

    // keep the draft in localStorage
    useEffect(() => {
        if (!persist) return;
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
        } catch {
            /* storage full or blocked */
        }
    }, [d, persist]);

    const set = <K extends keyof SkillDraft>(k: K, v: SkillDraft[K]) => setD(prev => ({ ...prev, [k]: v }));
    const setStep = (i: number, v: string) => set("steps", d.steps.map((s, j) => (j === i ? v : s)));

    const md = useMemo(() => toSkillMd(d), [d]);
    // The skill is filed under its author: the repo's owner for an import, else the submitter.
    const owner = source?.owner ?? gh.login;
    const issues = useMemo(() => validate(d, taken, owner), [d, taken, owner]);
    const err = (f: keyof SkillDraft) => (touched || f === "name" ? issues.find(i => i.field === f)?.message : undefined);
    const nameError = d.name ? err("name") : undefined;
    // An imported skill nobody changed goes in as [Import] (the whole folder, from the
    // commit the bot checks); anything written or edited here goes in as [New].
    const asImport = !!source && md === source.original;
    // A device skill nobody changed is sent as the exact file that was picked, not the
    // form's rebuild (same frontmatter order, comments, line breaks). Its frontmatter
    // name has to be the form's name too, or the bot would refuse it.
    const sendMd = local && md === local.original && parseFrontmatter(local.found.md).name === d.name ? local.found.md : md;
    const url = useMemo(() => (source && md === source.original ? importIssueUrl(source.owner, source.repo, source.branch, [source.dir || "/"]) : newIssueUrl(d, sendMd)), [d, md, sendMd, source]);
    const tooLong = !asImport && url.length > URL_MAX;
    const ready = issues.length === 0;
    const lines = md.split("\n").length;
    const installFromRepo = source ? `${CLI.npm} add skill ${source.owner}/${source.repo} --skill ${source.name}` : "";

    const download = () => {
        const blob = new Blob([md], { type: "text/markdown" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "SKILL.md";
        a.click();
        URL.revokeObjectURL(a.href);
    };
    const reset = () => {
        setD(EMPTY_DRAFT);
        setTouched(false);
        setSource(null);
        setLocal(null);
    };
    const importSkill = (f: FoundSkill, scan: ScanResult) => {
        const draft = fromSkillMd(f.md, f.folder);
        setD(draft);
        setTouched(true);
        setSource({ owner: scan.ref.owner, repo: scan.ref.repo, branch: scan.ref.branch, path: f.path, dir: f.dir, files: f.files, name: f.name, original: toSkillMd(draft) });
        setLocal(null);
        document.getElementById("skill-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    const importLocal = (f: FoundSkill, scan: LocalScan) => {
        const draft = fromSkillMd(f.md, f.folder);
        setD(draft);
        setTouched(true);
        setSource(null);
        setLocal({ scan, found: f, original: toSkillMd(draft) });
        setLocalZip("idle");
        document.getElementById("skill-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    // The folder as a .zip to attach to the issue: the link only carries SKILL.md, so the
    // other files travel this way. SKILL.md is the form's version, edits included.
    const downloadLocalZip = async () => {
        if (!local) return;
        setLocalZip("busy");
        try {
            const name = d.name || local.found.folder;
            const entries = (await localFiles(local.scan, local.found, name)).filter(e => e.path !== `${name}/SKILL.md`);
            entries.unshift({ path: `${name}/SKILL.md`, data: new TextEncoder().encode(sendMd) });
            saveBlob(makeZip(entries), `${name}.zip`);
            setLocalZip("idle");
        } catch {
            setLocalZip("error"); // a file moved or changed since it was picked
        }
    };
    const localExtra = local ? local.found.files - 1 : 0;

    // A skill too long for a plain link, or a device folder with more files than SKILL.md,
    // goes as a skill-bundle (gzipped, a third to a quarter the size) when that fits.
    const needBundle = !asImport && (tooLong || localExtra > 0);
    const bundleKey = needBundle ? `${d.name}\n${local?.found.path ?? ""}\n${sendMd}` : "";
    const [bundle, setBundle] = useState<Bundle | null>(null);
    useEffect(() => {
        if (!bundleKey) return;
        let live = true;
        (async () => {
            const { files, left } = local ? await localBundleFiles(local.scan, local.found, sendMd) : { files: [{ path: "SKILL.md", text: sendMd }], left: [] };
            const packed = await newIssueBundleUrl(d.name, files);
            if (live) setBundle({ key: bundleKey, ...packed, files: files.length, left });
        })().catch(() => {
            if (live) setBundle({ key: bundleKey, error: true }); // no CompressionStream, or a file changed since it was picked
        });
        return () => {
            live = false;
        };
    }, [bundleKey, local, sendMd, d.name]);
    const packed = bundle && bundle.key === bundleKey && !("error" in bundle) ? bundle : null;
    const packing = needBundle && bundle?.key !== bundleKey;
    const useBundle = !!packed && packed.url.length <= URL_MAX;
    // A bundle too long for a link still fits an issue up to API_BUNDLE_MAX: then it's
    // pasted (or sent signed in) instead, so files besides SKILL.md aren't dropped.
    const pasteBundle = !!packed && packed.field.length <= API_BUNDLE_MAX;
    const pasteFlow = !useBundle && (tooLong || (localExtra > 0 && pasteBundle));
    const href = asImport ? url : useBundle ? packed.url : pasteFlow ? newIssueBlankUrl(d.name) : url;
    // Too long for a link: the button still works. It copies the skill and opens the
    // blank [New] form to paste it into (the copy runs inside the click, so it's allowed).
    // What's copied is the packed bundle when it fits an issue, so every file goes along
    // (the bot unpacks a bundle pasted into the SKILL.md field); otherwise just SKILL.md.
    // Remembers what was copied, so an edit after copying clears the message.
    const pasteText = pasteBundle ? packed.field : sendMd;
    const [copied, setCopied] = useState<{ md: string; ok: boolean } | null>(null);
    const copy = copied?.md === pasteText ? (copied.ok ? "copied" : "failed") : "idle";
    const copyAndOpen = () => {
        if (!navigator.clipboard) return setCopied({ md: pasteText, ok: false });
        navigator.clipboard.writeText(pasteText).then(
            () => setCopied({ md: pasteText, ok: true }),
            () => setCopied({ md: pasteText, ok: false })
        );
    };
    const submit = (e: React.MouseEvent<HTMLAnchorElement>) => {
        if (!ready || packing) {
            e.preventDefault();
            setTouched(true);
            return;
        }
        if (!pasteFlow) return;
        copyAndOpen();
    };

    // Too big even packed for a link: sign in with GitHub and the site opens the issue as
    // you (functions/api/github/*). Only where those functions run and are configured.
    const [terms, setTerms] = useState(false);
    const [sent, setSent] = useState<{ status: "idle" | "busy" | "error"; error?: string } | { status: "done"; url: string; number: number; key: string }>({ status: "idle" });
    const apiMode = pasteFlow && !!gh.available && !!packed && packed.field.length <= API_BUNDLE_MAX;
    const sentHere = sent.status === "done" && sent.key === bundleKey ? sent : null;
    const signIn = () => {
        // A window, not a redirect: a folder picked from the device only lives in this tab.
        if (!window.open("/api/github/login", "gh-signin", "popup,width=640,height=760")) window.location.href = new URL("/api/github/login", window.location.origin).href; // popup blocked: the draft survives, a picked folder does not
    };
    const sendIssue = async () => {
        if (!ready || !packed || !terms) return setTouched(true);
        setSent({ status: "busy" });
        try {
            const res = await fetch("/api/github/issue", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: d.name, bundle: packed.field, terms }),
            });
            const data = (await res.json().catch(() => ({}))) as { url?: string; number?: number; error?: string; signin?: boolean };
            if (data.signin) gh.refresh();
            if (!res.ok || !data.url) return setSent({ status: "error", error: data.error ?? `Couldn't open the issue (${res.status}).` });
            setSent({ status: "done", url: data.url, number: data.number ?? 0, key: bundleKey });
        } catch {
            setSent({ status: "error", error: "Couldn't reach the site. Check your connection and try again." });
        }
    };

    return (
        <div className="flex flex-col gap-8">
            <ImportPanel taken={taken} onImport={importSkill} onImportLocal={importLocal} />

            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-8 lg:gap-10 items-start">
                {/* ---------- form ---------- */}
                <form id="skill-form" className="relative scroll-mt-24 flex flex-col gap-7 border border-border bg-card/40 p-5 sm:p-6" onSubmit={e => e.preventDefault()}>
                    <Brackets size={10} inset={-1} />

                    {source && (
                        <div className="-mx-5 sm:-mx-6 -mt-5 sm:-mt-6 px-5 sm:px-6 py-3 border-b border-dashed border-border bg-primary/5 font-mono text-[11px] text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className="text-primary">↳ imported</span>
                            <span className="text-foreground break-all">
                                {source.owner}/{source.repo}/{source.path}
                            </span>
                            {source.files > 1 && <span>· {asImport ? `${source.files} files, all imported` : `edited: only SKILL.md is sent`}</span>}
                        </div>
                    )}
                    {local && (
                        <div className="-mx-5 sm:-mx-6 -mt-5 sm:-mt-6 px-5 sm:px-6 py-3 border-b border-dashed border-border bg-primary/5 font-mono text-[11px] text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className="text-primary">↳ {local.scan.source.kind === "folder" ? "from this device" : local.scan.source.label}</span>
                            <span className="text-foreground break-all">
                                {local.scan.root}/{local.found.path}
                            </span>
                            <span>
                                · {local.found.files} file{local.found.files === 1 ? "" : "s"}
                                {md !== local.original && ", edited"}
                            </span>
                        </div>
                    )}

                    <Field
                        n={1}
                        label="name"
                        error={nameError}
                        hint="The folder name and the slash command, e.g. code-review → /code-review."
                        aside={<span className="normal-case tracking-normal text-muted-foreground/60 truncate">{skillFilePath(d.name, owner)}</span>}
                    >
                        <div className="flex items-stretch">
                            <span className="flex items-center px-3 border border-r-0 border-border font-mono text-sm text-primary select-none">/</span>
                            <input
                                className={INPUT}
                                value={d.name}
                                onChange={e => set("name", e.target.value.toLowerCase().replace(/[\s_]+/g, "-"))}
                                placeholder="code-review"
                                spellCheck={false}
                                autoComplete="off"
                                aria-invalid={!!nameError}
                            />
                        </div>
                    </Field>

                    <Field n={2} label="title" hint="The heading of the SKILL.md. Leave it empty to use the name.">
                        <input className={INPUT} value={d.title} onChange={e => set("title", e.target.value)} placeholder={titleFromName(d.name || "code-review")} />
                    </Field>

                    <Field
                        n={3}
                        label="description"
                        error={err("description")}
                        hint="Agents read this to decide when to load the skill. Start with when: “Load this skill when …”."
                        aside={
                            <span className={`tabular-nums normal-case tracking-normal ${d.description.length > DESCRIPTION_MAX ? "text-red-400" : "text-muted-foreground/60"}`}>
                                {d.description.length}/{DESCRIPTION_MAX}
                            </span>
                        }
                    >
                        <textarea
                            className={`${INPUT} min-h-24 resize-y leading-relaxed`}
                            value={d.description}
                            onChange={e => set("description", e.target.value)}
                            placeholder="Load this skill when reviewing a pull request - correctness first, then risk, then style."
                        />
                    </Field>

                    <div className="grid grid-cols-1 gap-7">
                        <Field n={4} label="category">
                            <div className="flex flex-wrap border-l border-t border-border">
                                {CATEGORY_OPTIONS.map(c => (
                                    <button
                                        key={c}
                                        type="button"
                                        aria-pressed={d.category === c}
                                        onClick={() => set("category", c)}
                                        className={`px-3 h-9 border-r border-b border-border font-mono text-[11px] uppercase tracking-widest cursor-pointer transition-colors ${d.category === c ? "bg-foreground text-background font-bold" : "text-muted-foreground hover:text-foreground hover:bg-muted/40"}`}
                                    >
                                        {c}
                                    </button>
                                ))}
                            </div>
                        </Field>
                        <Field n={5} label="role" hint="Optional, e.g. Troubleshooting.">
                            <input className={INPUT} value={d.role} onChange={e => set("role", e.target.value)} placeholder="Code review" />
                        </Field>
                    </div>

                    <Field n={6} label="slash command" hint="Lets people run it as /name in agents that support it (user-invocable).">
                        <button
                            type="button"
                            role="switch"
                            aria-checked={d.invocable}
                            onClick={() => set("invocable", !d.invocable)}
                            className="self-start flex items-center gap-3 font-mono text-xs text-foreground cursor-pointer"
                        >
                            <span className={`relative w-9 h-5 border transition-colors ${d.invocable ? "border-primary bg-primary/20" : "border-border"}`}>
                                <span className={`absolute top-0.5 w-3.5 h-3.5 transition-all ${d.invocable ? "left-[18px] bg-primary" : "left-0.5 bg-muted-foreground"}`} />
                            </span>
                            {d.invocable ? `on · /${d.name || "name"}` : "off"}
                        </button>
                    </Field>

                    {d.body !== null ? (
                        <Field
                            n={7}
                            label="body"
                            error={err("body")}
                            hint="Imported as is: everything after the Category line, in Markdown."
                            aside={
                                <button type="button" onClick={() => set("body", null)} className="normal-case tracking-normal text-muted-foreground hover:text-foreground cursor-pointer">
                                    use guided fields instead
                                </button>
                            }
                        >
                            <textarea
                                className={`${INPUT} min-h-80 max-h-[40rem] resize-y leading-relaxed text-[13px] [field-sizing:content]`}
                                value={d.body}
                                onChange={e => set("body", e.target.value)}
                                spellCheck={false}
                                aria-label="Skill body (Markdown)"
                            />
                        </Field>
                    ) : (
                        <>
                            <Field n={7} label="purpose" hint="One or two sentences on what the skill achieves.">
                                <textarea
                                    className={`${INPUT} min-h-20 resize-y leading-relaxed`}
                                    value={d.purpose}
                                    onChange={e => set("purpose", e.target.value)}
                                    placeholder="Catch real defects before merge without drowning the author in nits."
                                />
                            </Field>

                            <Field n={8} label="workflow" error={err("steps")} hint="The steps the agent follows, in order. Markdown is fine.">
                                <ol className="flex flex-col gap-2">
                                    {d.steps.map((s, i) => (
                                        <li key={i} className="flex items-start gap-2">
                                            <span className="w-7 pt-2.5 font-mono text-[11px] tabular-nums text-muted-foreground/60 text-right shrink-0">{i + 1}.</span>
                                            <textarea
                                                rows={1}
                                                className={`${INPUT} resize-y leading-relaxed min-h-10 [field-sizing:content]`}
                                                value={s}
                                                onChange={e => setStep(i, e.target.value)}
                                                placeholder={i === 0 ? "**Read the diff.** Understand intent before judging lines." : "Next step"}
                                                aria-label={`Step ${i + 1}`}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => set("steps", d.steps.filter((_, j) => j !== i))}
                                                disabled={d.steps.length <= 1}
                                                aria-label={`Remove step ${i + 1}`}
                                                className="w-9 h-10 shrink-0 border border-border font-mono text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                                            >
                                                ×
                                            </button>
                                        </li>
                                    ))}
                                </ol>
                                <button type="button" onClick={() => set("steps", [...d.steps, ""])} className="self-start ml-9 font-mono text-[11px] uppercase tracking-widest text-muted-foreground hover:text-foreground cursor-pointer">
                                    + add step
                                </button>
                            </Field>

                            <Field n={9} label="rules" hint="Optional. Hard rules, do / don't lists, or anything else, in Markdown.">
                                <textarea
                                    className={`${INPUT} min-h-24 resize-y leading-relaxed`}
                                    value={d.rules}
                                    onChange={e => set("rules", e.target.value)}
                                    placeholder={"- Never approve with failing CI.\n- Flag security issues first."}
                                />
                            </Field>
                        </>
                    )}
                </form>

                {/* ---------- preview + submit ---------- */}
                <div className="lg:sticky lg:top-24 flex flex-col gap-4 min-w-0">
                    <figure className="dark relative border border-code-border bg-code text-code-foreground font-mono min-w-0">
                        <Brackets size={12} inset={-1} color="hsl(var(--muted-foreground) / 0.5)" />
                        <figcaption className="flex items-center gap-3 h-9 pl-3 pr-1 border-b border-code-border text-[10px] uppercase tracking-widest text-code-muted">
                            <span className="text-code-foreground font-bold">preview</span>
                            <span className="truncate normal-case tracking-normal">{skillFilePath(d.name, owner)}</span>
                            <span className="ml-auto tabular-nums shrink-0">{lines} lines</span>
                            <CopyButton text={md} label="Copy SKILL.md" className="w-7! h-7!" />
                        </figcaption>
                        <pre className="max-h-[28rem] overflow-auto px-0 py-3 text-[11.5px] leading-[1.7] [font-variant-ligatures:none]">
                            {md
                                .trimEnd()
                                .split("\n")
                                .map((l, i) => (
                                    <span key={i} className="flex">
                                        <span className="w-10 shrink-0 pr-3 text-right text-code-muted/40 select-none tabular-nums">{i + 1}</span>
                                        <span
                                            className={`pr-4 whitespace-pre-wrap break-words min-w-0 ${
                                                l === "---" || /^[a-z-]+:/.test(l) ? "text-code-muted" : l.startsWith("#") ? "text-code-foreground font-bold" : l.startsWith("Category:") ? "text-primary" : ""
                                            }`}
                                        >
                                            {l || " "}
                                        </span>
                                    </span>
                                ))}
                        </pre>
                    </figure>

                    {/* checklist */}
                    <ul className="flex flex-col gap-1.5 font-mono text-[11px]">
                        {(
                            [
                                ["valid name", !issues.some(i => i.field === "name")],
                                ["description says when to load it", !issues.some(i => i.field === "description")],
                                [d.body !== null ? "has a body" : "has a purpose or workflow", !issues.some(i => i.field === "steps" || i.field === "body")],
                            ] as const
                        ).map(([label, ok]) => (
                            <li key={label} className={ok ? "text-foreground" : "text-muted-foreground/60"}>
                                <span className={ok ? "text-primary" : ""}>{ok ? "✓" : "○"}</span> {label}
                            </li>
                        ))}
                    </ul>

                    {apiMode && (
                        <label className="flex items-start gap-2 text-xs text-muted-foreground leading-relaxed cursor-pointer">
                            <input type="checkbox" checked={terms} onChange={e => setTerms(e.target.checked)} className="accent-primary mt-0.5" />
                            <span>I wrote this skill (or have the right to submit it), and it can be published in {SKILLS_REPO} under the MIT License.</span>
                        </label>
                    )}
                    <div className="flex flex-wrap items-stretch gap-2">
                        {apiMode ? (
                            sentHere ? (
                                <a href={sentHere.url} target="_blank" rel="noopener noreferrer" className="flex-1 min-w-48 flex items-center justify-center gap-2 h-11 px-4 font-mono text-xs uppercase tracking-widest font-bold bg-primary text-primary-foreground hover:bg-primary/90">
                                    open issue #{sentHere.number} ↗
                                </a>
                            ) : gh.login ? (
                                <button
                                    type="button"
                                    onClick={sendIssue}
                                    disabled={!ready || !terms || sent.status === "busy"}
                                    className="flex-1 min-w-48 flex items-center justify-center gap-2 h-11 px-4 font-mono text-xs uppercase tracking-widest font-bold transition-colors bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed"
                                >
                                    {sent.status === "busy" ? "opening issue…" : `submit as @${gh.login} ↗`}
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={signIn}
                                    disabled={!ready}
                                    className="flex-1 min-w-48 flex items-center justify-center gap-2 h-11 px-4 font-mono text-xs uppercase tracking-widest font-bold transition-colors bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed"
                                >
                                    sign in with GitHub to submit ↗
                                </button>
                            )
                        ) : (
                        <a
                            href={ready && !packing ? href : undefined}
                            onClick={submit}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-disabled={!ready || packing}
                            className={`flex-1 min-w-48 flex items-center justify-center gap-2 h-11 px-4 font-mono text-xs uppercase tracking-widest font-bold transition-colors ${
                                ready && !packing ? "bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer" : "bg-muted text-muted-foreground cursor-not-allowed"
                            }`}
                        >
                            {asImport ? "submit import for review ↗" : packing ? "packing…" : pasteFlow ? "copy & open form ↗" : "submit for review ↗"}
                        </a>
                        )}
                        {local && localExtra > 0 ? (
                            <button type="button" onClick={downloadLocalZip} disabled={localZip === "busy"} className={GHOST_BTN} title={`SKILL.md and the other ${localExtra} file${localExtra === 1 ? "" : "s"} of the folder`}>
                                {localZip === "busy" ? "packing…" : localZip === "error" ? "retry .zip" : "download .zip"}
                            </button>
                        ) : (
                            <button type="button" onClick={download} className={GHOST_BTN}>
                                download
                            </button>
                        )}
                        <button type="button" onClick={reset} className={GHOST_BTN}>
                            reset
                        </button>
                    </div>

                    <p className="text-xs text-muted-foreground leading-relaxed">
                        {packing ? (
                            <>Packing the skill to fit in the link…</>
                        ) : useBundle ? (
                            <>
                                Opens a <code className="font-mono">[New]: {d.name || "my-skill"}</code> issue with the whole skill packed into its SKILL.md field as a compressed bundle: {packed.files} file{packed.files === 1 ? "" : "s"}, {kb(packed.rawBytes)} squeezed to {kb(packed.packedBytes)}. Leave that block as it is: the bot unpacks it and lists every file for the reviewer.
                            </>
                        ) : apiMode ? (
                            sentHere ? (
                                <span className="text-primary">
                                    Opened issue #{sentHere.number} as @{gh.login ?? "you"}. The bot unpacks the skill and reports on the issue in a minute or so.
                                </span>
                            ) : (
                                <>
                                    {sent.status === "error" && <span className="text-red-400">{sent.error} </span>}
                                    This skill is too big for a GitHub link even packed ({kb(packed.packedBytes)}), so the site opens the <code className="font-mono">[New]: {d.name || "my-skill"}</code> issue for you, as you, with all {packed.files} file{packed.files === 1 ? "" : "s"}.{" "}
                                    {gh.login ? (
                                        <>
                                            Signed in as <span className="text-foreground">@{gh.login}</span> ·{" "}
                                            <button type="button" onClick={gh.signOut} className="underline underline-offset-4 hover:text-foreground cursor-pointer">
                                                sign out
                                            </button>
                                        </>
                                    ) : (
                                        <>The sign-in only lets this site open issues in {SKILLS_REPO}.</>
                                    )}{" "}
                                    Rather not sign in?{" "}
                                    <a href={newIssueBlankUrl(d.name)} onClick={copyAndOpen} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-foreground">
                                        copy &amp; open the form ↗
                                    </a>
                                    {copy === "copied" && <span className="text-primary"> {pasteBundle ? `The skill (${packed.files} file${packed.files === 1 ? "" : "s"}, packed) is` : "SKILL.md"} copied: paste it over the line in the form&apos;s SKILL.md field.</span>}
                                </>
                            )
                        ) : pasteFlow ? (
                            <>
                                {copy === "copied" ? (
                                    <span className="text-primary">
                                        {pasteBundle ? `The whole skill (${packed.files} file${packed.files === 1 ? "" : "s"}) is copied as a packed bundle.` : "SKILL.md copied."} It&apos;s too long to pre-fill, so on GitHub select the line in the <span className="font-mono">SKILL.md</span> field and paste over it (Ctrl+V / Cmd+V).{pasteBundle && " Leave the block as it is: the bot unpacks it."}
                                    </span>
                                ) : copy === "failed" ? (
                                    <span className="text-red-400">Couldn&apos;t copy it. Use the copy button on the preview, then paste it into the form.</span>
                                ) : (
                                    <>
                                        This skill is too long for GitHub to pre-fill from a link{packed ? `, even compressed (${kb(packed.packedBytes)})` : ""}. The button copies {pasteBundle ? `the whole skill (${packed.files} file${packed.files === 1 ? "" : "s"}, packed)` : "the SKILL.md"} and opens the <code className="font-mono">[New]: {d.name || "my-skill"}</code> form; paste it into its <span className="font-mono">SKILL.md</span> field.
                                    </>
                                )}
                                {local && localExtra > 0 && !pasteBundle && <> Only the SKILL.md fits in an issue: to send the other {localExtra} file{localExtra === 1 ? "" : "s"} too, push the folder to a public repo and import it, so the bot copies everything.</>}
                            </>
                        ) : local && localExtra > 0 ? (
                            <>
                                Opens a <code className="font-mono">[New]: {d.name || "my-skill"}</code> issue with the SKILL.md filled in. The other {localExtra} file{localExtra === 1 ? "" : "s"} {packed ? `don't fit in an issue, even compressed (${kb(packed.packedBytes)})` : "couldn't be packed"}: push the folder to a public repo and import it, so the bot copies everything.
                            </>
                        ) : asImport ? (
                            <>
                                Opens an <code className="font-mono">[Import]: {source!.owner}/{source!.repo}</code> issue in <code className="font-mono">{SKILLS_REPO}</code> for this folder. The bot copies every file in it from the commit it checked.
                            </>
                        ) : (
                            <>
                                Opens a <code className="font-mono">[New]: {d.name || "my-skill"}</code> issue in <code className="font-mono">{SKILLS_REPO}</code> with the SKILL.md filled in. Your draft stays in this browser until you reset it.
                            </>
                        )}
                    </p>
                    {useBundle && packed.left.length > 0 && (
                        <p className="text-xs text-amber-400 leading-relaxed">
                            Left out of the bundle:{" "}
                            {packed.left.map((f, i) => (
                                <span key={f.path}>
                                    {i > 0 && ", "}
                                    <code className="font-mono">{f.path}</code> (rename it: letters, digits, . _ - only)
                                </span>
                            ))}
                            . Rename them and pick the folder again, or push it to a public repo and import it.
                        </p>
                    )}

                    <ol className="flex flex-col font-mono text-[11px] border border-border divide-y divide-border">
                        {REVIEW_STEPS.map(([label, text], i) => (
                            <li key={label} className="grid grid-cols-[2rem_6.5rem_1fr] items-baseline gap-2 px-3 py-2">
                                <span className="tabular-nums text-muted-foreground/50">{String(i + 1).padStart(2, "0")}</span>
                                <span className="uppercase tracking-widest text-[10px] text-foreground">{label}</span>
                                <span className="text-muted-foreground leading-relaxed">{text}</span>
                            </li>
                        ))}
                        <li className="px-3 py-2">
                            <a href={SUBMISSIONS_URL} target="_blank" rel="noopener noreferrer" className="uppercase tracking-widest text-[10px] text-muted-foreground hover:text-foreground">
                                see open submissions ↗
                            </a>
                        </li>
                    </ol>

                    {source && (
                        <div className="border-t border-dashed border-border pt-4 flex flex-col gap-2">
                            <span className={LABEL}>or install it from your repo today</span>
                            <CopyCommand setup={SETUP_CMD.npm} command={installFromRepo} />
                            <p className="text-xs text-muted-foreground leading-relaxed">The CLI installs from any public repo, so people can use your skill before it lands in the catalog.</p>
                        </div>
                    )}

                    <div className="border-t border-dashed border-border pt-4 flex flex-col gap-2">
                        <span className={LABEL}>try it first</span>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                            Save the file as <code className="font-mono text-foreground">.claude/skills/{d.name || "my-skill"}/SKILL.md</code> in a project (or the folder your agent reads) and run it
                            {d.invocable ? ` with /${d.name || "my-skill"}` : ""} before you submit.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
