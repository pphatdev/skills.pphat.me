"use client";

import React, { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Brackets } from "../Brackets";
import { CopyButton } from "../CopyCommand";
import { SKILLS_REPO } from "@/lib/skills";
import { makeZip } from "@/lib/zip";
import {
    CATEGORY_OPTIONS,
    DESCRIPTION_MAX,
    EMPTY_DRAFT,
    URL_MAX,
    bulkFiles,
    bulkRows,
    fromSkillMd,
    IMPORT_MAX,
    SUBMISSIONS_URL,
    importIssueUrl,
    newIssueBlankUrl,
    newIssueUrl,
    parseRepoInput,
    scanRepo,
    skillFilePath,
    titleFromName,
    toSkillMd,
    validate,
    type BulkRow,
    type FoundSkill,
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

type ScanState = { status: "idle" } | { status: "loading" } | { status: "error"; error: string } | { status: "done"; scan: ScanResult };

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
    const installAll = `npx pphat add skill ${repo}`;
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
                    <div className="dark flex items-center gap-2 h-10 pl-3 pr-1 border border-code-border bg-code text-code-foreground text-[11px]">
                        <span className="text-code-muted select-none">$</span>
                        <code className="flex-1 truncate">{installAll}</code>
                        <CopyButton text={installAll} label={`Copy: ${installAll}`} />
                    </div>
                </div>
            </div>
        </div>
    );
}

/**
 * Import from an existing repo: paste `owner/repo` (or a GitHub link to a folder or a
 * SKILL.md), list the skills found, and load one into the form.
 */
function ImportPanel({ taken, onImport }: { taken: string[]; onImport: (f: FoundSkill, scan: ScanResult) => void }) {
    const [input, setInput] = useState("");
    const [state, setState] = useState<ScanState>({ status: "idle" });
    const [bulk, setBulk] = useState(false);

    const run = async (e: React.FormEvent) => {
        e.preventDefault();
        const ref = parseRepoInput(input);
        if (!ref) return setState({ status: "error", error: "Use owner/repo or a github.com link, e.g. pphatdev/skills." });
        setState({ status: "loading" });
        setBulk(false);
        try {
            const scan = await scanRepo(ref);
            setState(scan.skills.length ? { status: "done", scan } : { status: "error", error: `No SKILL.md found in ${ref.owner}/${ref.repo}${ref.path ? `/${ref.path}` : ""}.` });
        } catch (err) {
            setState({ status: "error", error: err instanceof Error ? err.message : "Couldn't reach GitHub." });
        }
    };

    return (
        <section aria-label="Import from your repo" className="relative border border-border bg-card/40 font-mono">
            <Brackets size={10} inset={-1} />
            <form onSubmit={run} className="flex items-center gap-3 h-12 pl-4 pr-1.5 border-b border-border text-sm">
                <span className="shrink-0 text-muted-foreground select-none">$ import</span>
                <input
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    placeholder="owner/repo or a GitHub link to your skill"
                    aria-label="GitHub repository"
                    spellCheck={false}
                    autoComplete="off"
                    className="flex-1 min-w-0 bg-transparent outline-none text-foreground placeholder:text-muted-foreground/50"
                />
                <button
                    type="submit"
                    disabled={!input.trim() || state.status === "loading"}
                    className="h-9 px-4 bg-foreground text-background text-[11px] uppercase tracking-widest font-bold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                    {state.status === "loading" ? "scanning…" : "scan"}
                </button>
            </form>

            {state.status === "idle" && (
                <p className="px-4 py-3 text-xs text-muted-foreground leading-relaxed font-sans">
                    Already wrote a skill? Point at your public repo and pick a <code className="font-mono">SKILL.md</code> to load it into the form below. The page only talks to GitHub.
                </p>
            )}
            {state.status === "loading" && <p className="px-4 py-3 text-[11px] text-muted-foreground animate-pulse">reading the repo tree…</p>}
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
                    <ul className="max-h-72 overflow-auto divide-y divide-border">
                        {state.scan.skills.map(f => (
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
                                    onClick={() => onImport(f, state.scan)}
                                    className="shrink-0 h-8 px-3 border border-border text-[11px] uppercase tracking-widest text-foreground hover:bg-foreground hover:text-background transition-colors cursor-pointer"
                                >
                                    use →
                                </button>
                            </li>
                        ))}
                    </ul>
                    )}
                </div>
            )}
        </section>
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
    const issues = useMemo(() => validate(d, taken), [d, taken]);
    const err = (f: keyof SkillDraft) => (touched || f === "name" ? issues.find(i => i.field === f)?.message : undefined);
    const nameError = d.name ? err("name") : undefined;
    // An imported skill nobody changed goes in as [Import] (the whole folder, from the
    // commit the bot checks); anything written or edited here goes in as [New].
    const asImport = !!source && md === source.original;
    const url = useMemo(() => (source && md === source.original ? importIssueUrl(source.owner, source.repo, source.branch, [source.dir || "/"]) : newIssueUrl(d)), [d, md, source]);
    const tooLong = !asImport && url.length > URL_MAX;
    const ready = issues.length === 0;
    const lines = md.split("\n").length;
    const installFromRepo = source ? `npx pphat add skill ${source.owner}/${source.repo} --skill ${source.name}` : "";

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
    };
    const importSkill = (f: FoundSkill, scan: ScanResult) => {
        const draft = fromSkillMd(f.md, f.folder);
        setD(draft);
        setTouched(true);
        setSource({ owner: scan.ref.owner, repo: scan.ref.repo, branch: scan.ref.branch, path: f.path, dir: f.dir, files: f.files, name: f.name, original: toSkillMd(draft) });
        document.getElementById("skill-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    const submit = (e: React.MouseEvent<HTMLAnchorElement>) => {
        if (!ready || tooLong) {
            e.preventDefault();
            setTouched(true);
        }
    };

    return (
        <div className="flex flex-col gap-8">
            <ImportPanel taken={taken} onImport={importSkill} />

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

                    <Field
                        n={1}
                        label="name"
                        error={nameError}
                        hint="The folder name and the slash command, e.g. code-review → /code-review."
                        aside={<span className="normal-case tracking-normal text-muted-foreground/60 truncate">{skillFilePath(d.name)}</span>}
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

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-7">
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
                            <span className="truncate normal-case tracking-normal">{skillFilePath(d.name)}</span>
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

                    <div className="flex flex-wrap items-stretch gap-2">
                        <a
                            href={ready && !tooLong ? url : undefined}
                            onClick={submit}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-disabled={!ready || tooLong}
                            className={`flex-1 min-w-48 flex items-center justify-center gap-2 h-11 px-4 font-mono text-xs uppercase tracking-widest font-bold transition-colors ${
                                ready && !tooLong ? "bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer" : "bg-muted text-muted-foreground cursor-not-allowed"
                            }`}
                        >
                            {asImport ? "submit import for review ↗" : "submit for review ↗"}
                        </a>
                        <button type="button" onClick={download} className={GHOST_BTN}>
                            download
                        </button>
                        <button type="button" onClick={reset} className={GHOST_BTN}>
                            reset
                        </button>
                    </div>

                    <p className="text-xs text-muted-foreground leading-relaxed">
                        {tooLong ? (
                            <>
                                This skill is too long to pass to GitHub in a link. Copy the SKILL.md, then{" "}
                                <a href={newIssueBlankUrl(d.name)} target="_blank" rel="noopener noreferrer" className="text-foreground underline underline-offset-4">
                                    open the [New] form ↗
                                </a>{" "}
                                and paste it in.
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
                            <div className="dark flex items-center gap-2 h-10 pl-3 pr-1 border border-code-border bg-code text-code-foreground font-mono text-[11px]">
                                <span className="text-code-muted select-none">$</span>
                                <code className="flex-1 truncate">{installFromRepo}</code>
                                <CopyButton text={installFromRepo} label={`Copy: ${installFromRepo}`} />
                            </div>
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
