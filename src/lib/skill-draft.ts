import { SKILL_CATEGORIES, SKILLS_REPO, parseFrontmatter, type SkillCategory } from "./skills";
import type { ZipEntry } from "./zip";
import { skillFiles } from "./skill-files";
import { isZip, unzip } from "./unzip";

/**
 * Builds a SKILL.md from the submit form, in the same shape as the files in
 * pphatdev/skills (frontmatter `name` / `description` / `user-invocable`, then an H1,
 * a `Category:` line the catalog parser reads, and the sections).
 */

export type SkillDraft = {
    name: string;
    title: string;
    description: string;
    invocable: boolean;
    category: SkillCategory;
    /** Text after the category, e.g. "Troubleshooting". */
    role: string;
    purpose: string;
    /** One step per entry; blank entries are dropped. */
    steps: string[];
    /** Free-form Markdown appended as "## Rules". */
    rules: string;
    /**
     * The whole body (after the Category line), verbatim, for an imported skill.
     * When set it replaces purpose / steps / rules.
     */
    body: string | null;
    /**
     * Frontmatter keys the form has no field for (license, allowed-tools, metadata, ...),
     * verbatim, so an imported skill keeps them. Written after `user-invocable`.
     */
    frontmatter: string;
};

export const EMPTY_DRAFT: SkillDraft = {
    name: "",
    title: "",
    description: "",
    invocable: true,
    category: "development",
    role: "",
    purpose: "",
    steps: ["", ""],
    rules: "",
    body: null,
    frontmatter: "",
};

export const NAME_RE = /^[a-z0-9][a-z0-9-]*$/;
export const NAME_MAX = 64;
export const DESCRIPTION_MAX = 1024;
/** GitHub's new-file link carries the file in the query string; past this it gets cut off. */
export const URL_MAX = 7500;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "code-review" → "Code review". */
export const titleFromName = (name: string) => cap(name.replace(/-+/g, " ").trim());

/** Wrap prose at `width` columns for a folded YAML block. */
function wrap(text: string, width = 78): string[] {
    const lines: string[] = [];
    let line = "";
    for (const word of text.split(/\s+/).filter(Boolean)) {
        if (line && line.length + 1 + word.length > width) {
            lines.push(line);
            line = word;
        } else line = line ? `${line} ${word}` : word;
    }
    if (line) lines.push(line);
    return lines;
}

export type Issue = { field: keyof SkillDraft; message: string };

/**
 * Problems that would stop the CLI or the catalog from reading the skill. `taken` holds the
 * catalog's skill ids (`owner/name`); a name only clashes under the same owner, so the check
 * runs once the owner is known (the repo's owner for an import, else the signed-in login).
 */
export function validate(d: SkillDraft, taken: string[], owner?: string | null): Issue[] {
    const id = owner ? `${owner}/${d.name}`.toLowerCase() : null;
    const out: Issue[] = [];
    if (!d.name) out.push({ field: "name", message: "Give the skill a name." });
    else if (!NAME_RE.test(d.name)) out.push({ field: "name", message: "Use lowercase letters, digits and hyphens, starting with a letter or digit." });
    else if (d.name.length > NAME_MAX) out.push({ field: "name", message: `Keep the name under ${NAME_MAX} characters.` });
    else if (id && taken.some(t => t.toLowerCase() === id)) out.push({ field: "name", message: `"${owner}/${d.name}" already exists in the catalog. Pick another name.` });
    if (d.description.trim().length < 20) out.push({ field: "description", message: "Say when an agent should load this skill (at least 20 characters)." });
    else if (d.description.length > DESCRIPTION_MAX) out.push({ field: "description", message: `Keep the description under ${DESCRIPTION_MAX} characters.` });
    if (d.body !== null) {
        if (!d.body.trim()) out.push({ field: "body", message: "The body is empty. Add the instructions the agent should follow." });
    } else if (!d.purpose.trim() && !d.steps.some(s => s.trim())) out.push({ field: "steps", message: "Add a purpose or at least one workflow step." });
    return out;
}

/** The SKILL.md text for a draft. */
export function toSkillMd(d: SkillDraft): string {
    const name = d.name || "my-skill";
    const description = d.description.trim().replace(/\s+/g, " ");
    const steps = d.steps.map(s => s.trim()).filter(Boolean);
    const out = [
        "---",
        `name: ${name}`,
        "description: >-",
        ...(description ? wrap(description) : ["Describe when an agent should load this skill."]).map(l => `  ${l}`),
        `user-invocable: ${d.invocable}`,
        ...(d.frontmatter.trim() ? [d.frontmatter.trimEnd()] : []),
        "---",
        "",
        `# ${d.title.trim() || titleFromName(name)}`,
        "",
        `Category: ${cap(d.category)}${d.role.trim() ? ` - ${d.role.trim()}` : ""}`,
    ];
    if (d.body !== null) {
        if (d.body.trim()) out.push("", d.body.trim());
        return `${out.join("\n")}\n`;
    }
    if (d.purpose.trim()) out.push("", "## Purpose", "", d.purpose.trim());
    if (steps.length) out.push("", "## Workflow", "", ...steps.map((s, i) => `${i + 1}. ${s}`));
    if (d.rules.trim()) out.push("", "## Rules", "", d.rules.trim());
    return `${out.join("\n")}\n`;
}

/** Path of the new file in the skills repo. */
/** Where the bot files the skill: under the author's GitHub handle. */
export const skillFilePath = (name: string, owner?: string | null) => `.agents/skills/${owner || "<your-handle>"}/${name || "my-skill"}/SKILL.md`;

/* ---------- submission issues ----------
 * Submitting opens one of the issue forms in pphatdev/skills, filled in from the page.
 * A bot there validates the issue (label `validated` or `need-fix`), a maintainer reviews
 * it with /approve, /needs-fix or /reject, and on approval the bot publishes the skill.
 * Query keys are the forms' field ids (.github/ISSUE_TEMPLATE/*.yml in that repo).
 */

const ISSUE_NEW = `https://github.com/${SKILLS_REPO}/issues/new`;

function issueUrl(template: string, fields: Record<string, string>): string {
    return `${ISSUE_NEW}?${new URLSearchParams({ template, ...fields }).toString()}`;
}

/** [New]: the SKILL.md is pasted into the issue; the bot writes it to .agents/skills/<submitter>/<name>/. */
export function newIssueUrl(d: SkillDraft, md: string = toSkillMd(d)): string {
    const name = d.name || "my-skill";
    return issueUrl("1-new-skill.yml", { title: `[New]: ${name}`, name, skill: md });
}

/** Put in the SKILL.md field of the blank form, so the empty field says what to do. */
export const PASTE_HINT = "<!-- Your SKILL.md is on your clipboard: select this line and paste it here (Ctrl+V / Cmd+V). -->";

/**
 * The [New] form for a skill too long to pass in a link (GitHub caps it near 8k
 * characters). The page copies the SKILL.md first; the field holds PASTE_HINT.
 */
export function newIssueBlankUrl(name: string): string {
    const n = name || "my-skill";
    return issueUrl("1-new-skill.yml", { title: `[New]: ${n}`, name: n, skill: PASTE_HINT });
}

/* ---------- skill-bundle ---------- */

/**
 * First line of a skill-bundle: the whole skill folder gzipped into the [New] form's
 * SKILL.md field, for a skill too long for a prefilled link or with more files than
 * SKILL.md. Keep it in step with `unbundle` in pphatdev/skills' scripts/submissions/bot.mjs
 * (header, JSON shape, its LIMITS). A text file travels as `text`, any other as `base64`.
 */
export const BUNDLE_HEADER = "skill-bundle/1 gzip+base64";

/** Most bundle characters /api/github/issue takes: an issue body holds 65,536 (BUNDLE_MAX in functions/_shared/github.ts). */
export const API_BUNDLE_MAX = 64_000;

export type BundleFile = { path: string; text: string } | { path: string; base64: string };

/** Standard base64 of some bytes (a binary file in a bundle). */
function toBase64(bytes: Uint8Array): string {
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(bin);
}

/** The bytes as text when they're valid UTF-8 with no NUL (the bot's isText), else null. */
function asText(bytes: Uint8Array): string | null {
    if (bytes.includes(0)) return null;
    try {
        return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
    } catch {
        return null;
    }
}

/** gzip(JSON) as base64url, which needs no escaping in a URL. */
async function gzipBase64Url(text: string): Promise<string> {
    const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
    const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    return toBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** A [New] link carrying the skill as a bundle, plus how big it got. */
export async function newIssueBundleUrl(name: string, files: BundleFile[]): Promise<{ url: string; field: string; rawBytes: number; packedBytes: number }> {
    const n = name || "my-skill";
    const json = JSON.stringify({ files });
    const packed = await gzipBase64Url(json);
    const field = `${BUNDLE_HEADER}\n${packed}`;
    return {
        url: issueUrl("1-new-skill.yml", { title: `[New]: ${n}`, name: n, skill: field }),
        field,
        rawBytes: new TextEncoder().encode(json).length,
        packedBytes: packed.length,
    };
}

/** File paths the bot accepts (its SAFE_PATH): letters, digits, `.`, `_` and `-` per segment. */
const SAFE_PATH = /^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/;

/**
 * The files of a local skill for a bundle, SKILL.md being the form's version. Binary
 * files (images and the like) go in as base64. A file is left out, and named in `left`,
 * only when its path has characters the bot refuses.
 */
export async function localBundleFiles(scan: LocalScan, found: FoundSkill, md: string): Promise<{ files: BundleFile[]; left: { path: string; why: "path" }[] }> {
    const files: BundleFile[] = [{ path: "SKILL.md", text: md }];
    const left: { path: string; why: "path" }[] = [];
    for (const rel of found.paths) {
        if (rel === "SKILL.md") continue;
        if (!SAFE_PATH.test(rel)) {
            left.push({ path: rel, why: "path" });
            continue;
        }
        const bytes = new Uint8Array(await scan.files.get(found.dir ? `${found.dir}/${rel}` : rel)!.arrayBuffer());
        const text = asText(bytes);
        files.push(text === null ? { path: rel, base64: toBase64(bytes) } : { path: rel, text });
    }
    return { files, left };
}

/**
 * [Import]: the bot pins `ref` to a commit and copies each folder (every file in it).
 * `dirs` are folders relative to the repo root; empty means every skill in the repo.
 */
export function importIssueUrl(owner: string, repo: string, ref: string, dirs: string[]): string {
    const full = `${owner}/${repo}`;
    return issueUrl("2-import-skills.yml", { title: `[Import]: ${full}`, source: full, ref, skills: dirs.filter(Boolean).join("\n") });
}

/** [Verify]: claim a published skill by pointing at a repo you own that holds it. */
export function verifyIssueUrl(name: string): string {
    return issueUrl("3-verify-author.yml", { title: `[Verify]: ${name}`, skill: name });
}

/** Most skills the bot imports from one issue. */
export const IMPORT_MAX = 20;

/** Open submissions in the skills repo. */
export const SUBMISSIONS_URL = `https://github.com/${SKILLS_REPO}/issues?q=is%3Aissue+label%3Asubmission`;

export const CATEGORY_OPTIONS = SKILL_CATEGORIES;

/* ---------- import from an existing SKILL.md ---------- */

/**
 * A draft from an existing SKILL.md: frontmatter fields, the H1 as title, the
 * `Category:` line as category / role, and everything else kept verbatim as `body`.
 */
/** Keys the form edits itself; every other frontmatter key is kept verbatim. */
const FORM_KEYS = new Set(["name", "description", "user-invocable"]);

/**
 * The frontmatter minus the keys the form owns, line for line. A top-level `key:` line
 * starts an entry; indented lines, top-level `- item` lines and blanks belong to it.
 */
export function otherFrontmatter(md: string): string {
    const m = md.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (!m) return "";
    const keep: string[] = [];
    let skip = false;
    for (const line of m[1].split(/\r?\n/)) {
        const key = line.match(/^([A-Za-z][\w-]*):/)?.[1];
        if (key) skip = FORM_KEYS.has(key);
        if (!skip) keep.push(line);
    }
    return keep.join("\n").trim();
}

export function fromSkillMd(md: string, fallbackName: string): SkillDraft {
    const fm = parseFrontmatter(md);
    let rest = md.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "");
    const h1 = rest.match(/^#\s+(.+)$/m);
    if (h1) rest = rest.replace(h1[0], "");
    const cat = rest.match(/^Category:\s*(.+)$/im);
    if (cat) rest = rest.replace(cat[0], "");
    const line = cat?.[1]?.trim() ?? "";
    const head = line.split(/[\s(]/)[0].toLowerCase();
    const slug = (fm.name || fallbackName).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
    return {
        ...EMPTY_DRAFT,
        name: slug,
        title: h1?.[1]?.trim() ?? "",
        description: fm.description ?? "",
        invocable: fm["user-invocable"] !== "false",
        category: (SKILL_CATEGORIES as readonly string[]).includes(head) ? (head as SkillCategory) : "general",
        role: line.split(/\s+-\s+/)[1]?.trim() ?? "",
        body: rest.replace(/^\s+/, "").trimEnd(),
        frontmatter: otherFrontmatter(md),
    };
}

export type RepoRef = { owner: string; repo: string; branch?: string; path?: string };

/** "owner/repo", "github.com/owner/repo" or a /tree/ or /blob/ URL → its parts. */
export function parseRepoInput(input: string): RepoRef | null {
    const clean = input.trim().replace(/^https?:\/\//, "").replace(/^(www\.)?github\.com\//, "").replace(/[?#].*$/, "").replace(/\/+$/, "");
    const [owner, repo, kind, branch, ...path] = clean.split("/");
    if (!owner || !repo || !/^[\w.-]+$/.test(owner) || !/^[\w.-]+$/.test(repo)) return null;
    const ref: RepoRef = { owner, repo: repo.replace(/\.git$/, "") };
    if ((kind === "tree" || kind === "blob") && branch) {
        ref.branch = branch;
        const p = path.join("/").replace(/\/?SKILL\.md$/i, "");
        if (p) ref.path = p;
    }
    return ref;
}

export type FoundSkill = {
    /** Path of the SKILL.md in the repo. */
    path: string;
    /** Folder holding it ("" at the repo root). */
    dir: string;
    folder: string;
    name: string;
    description: string;
    files: number;
    /** Every file in the skill folder, relative to it (SKILL.md included). */
    paths: string[];
    md: string;
};
export type ScanResult = { ref: Required<Pick<RepoRef, "owner" | "repo" | "branch">>; skills: FoundSkill[]; truncated: boolean; /** raw.githubusercontent base for the branch */ raw: string };

/** At most this many SKILL.md files are read in one scan. */
const SCAN_MAX = 40;

/**
 * Find the SKILL.md files in a public GitHub repo, from the browser: two API calls
 * (repo for the default branch, then the tree), then each file from raw.githubusercontent.
 * Throws an Error with a readable message.
 */
export async function scanRepo(ref: RepoRef): Promise<ScanResult> {
    const api = `https://api.github.com/repos/${ref.owner}/${ref.repo}`;
    const get = async (url: string) => {
        const res = await fetch(url, { headers: { Accept: "application/vnd.github+json" } });
        if (res.status === 404) throw new Error(`Couldn't find ${ref.owner}/${ref.repo}${ref.branch ? ` at ${ref.branch}` : ""}. Check the name; private repos can't be read.`);
        if (res.status === 403 || res.status === 429) throw new Error("GitHub's rate limit for anonymous requests (60 an hour) is used up. Try again later.");
        if (!res.ok) throw new Error(`GitHub answered ${res.status}. Try again in a moment.`);
        return res.json();
    };
    const branch = ref.branch ?? ((await get(api)) as { default_branch: string }).default_branch;
    const tree = (await get(`${api}/git/trees/${encodeURIComponent(branch)}?recursive=1`)) as { tree: { path: string; type: string }[]; truncated?: boolean };
    const blobs = tree.tree.filter(t => t.type === "blob").map(t => t.path);
    const prefix = ref.path ? `${ref.path}/` : "";
    const all = blobs.filter(p => (p === `${prefix}SKILL.md` || (p.startsWith(prefix) && p.endsWith("/SKILL.md"))) && !p.split("/").some(s => s === "node_modules"));
    // Every skill folder, even past SCAN_MAX, so a parent skill never counts a child's files.
    const skillDirs = all.map(p => p.replace(/\/?SKILL\.md$/, ""));
    const found = all.slice(0, SCAN_MAX);
    const raw = `https://raw.githubusercontent.com/${ref.owner}/${ref.repo}/${encodeURIComponent(branch)}`;

    const skills = await Promise.all(
        found.map(async path => {
            const dir = path.replace(/\/?SKILL\.md$/, "");
            const folder = dir.split("/").pop() || ref.repo;
            const res = await fetch(`${raw}/${path.split("/").map(encodeURIComponent).join("/")}`);
            const md = res.ok ? await res.text() : "";
            const fm = parseFrontmatter(md);
            const paths = skillFiles(blobs, dir, skillDirs);
            return { path, dir, folder, name: fm.name || folder, description: fm.description ?? "", files: paths.length, paths, md };
        })
    );
    return { ref: { owner: ref.owner, repo: ref.repo, branch }, skills: skills.filter(s => s.md), truncated: !!tree.truncated, raw };
}

/* ---------- import from a folder on the device ---------- */

/** Where a local scan came from: a folder on the device, a .zip, or a link. */
export type LocalSource = { kind: "folder" | "zip" | "url" | "paste"; /** shown next to the root, e.g. "on this device" */ label: string };

/** Files read in the browser (a folder, a .zip, a link): its name, the skills in it, and every file by path. */
export type LocalScan = { root: string; source: LocalSource; skills: FoundSkill[]; files: Map<string, File> };

/** Files over this size are left out of a local folder (and its .zip). */
export const LOCAL_FILE_MAX = 1_000_000;

const skippedPath = (rel: string) => rel.split("/").some(s => SKIPPED_DIRS.has(s));

/** The skills among files already keyed by their path relative to `root`. */
async function scanFiles(root: string, source: LocalSource, files: Map<string, File>): Promise<LocalScan> {
    const blobs = [...files.keys()];
    const all = blobs.filter(p => p === "SKILL.md" || p.endsWith("/SKILL.md"));
    const skillDirs = all.map(p => p.replace(/\/?SKILL\.md$/, ""));
    const skills = await Promise.all(
        all.slice(0, SCAN_MAX).map(async (path, i) => {
            const dir = skillDirs[i];
            const folder = dir.split("/").pop() || root;
            const md = await files.get(path)!.text();
            const fm = parseFrontmatter(md);
            const paths = skillFiles(blobs, dir, skillDirs);
            return { path, dir, folder, name: fm.name || folder, description: fm.description ?? "", files: paths.length, paths, md };
        })
    );
    return { root, source, skills: skills.filter(s => s.md), files };
}

/**
 * Find the SKILL.md files in a folder picked with `<input webkitdirectory>`, read in the
 * browser only. Paths are made relative to the picked folder; `.git`, `node_modules` and
 * files over LOCAL_FILE_MAX are skipped.
 */
export async function scanLocalFolder(picked: File[]): Promise<LocalScan> {
    const root = picked[0]?.webkitRelativePath.split("/")[0] ?? "";
    return scanLocalEntries(
        root,
        picked.map(f => [f.webkitRelativePath.split("/").slice(1).join("/") || f.name, f])
    );
}

/**
 * The skills among files read from a folder some other way (dropped, or picked with
 * showDirectoryPicker), each keyed by its path relative to the folder `root`.
 */
export async function scanLocalEntries(root: string, entries: Iterable<[string, File]>, source: LocalSource = { kind: "folder", label: "on this device" }): Promise<LocalScan> {
    const files = new Map<string, File>();
    for (const [rel, f] of entries) {
        if (skippedPath(rel) || f.size > LOCAL_FILE_MAX) continue;
        files.set(rel, f);
    }
    return scanFiles(root, source, files);
}

/** Folders never walked when reading a folder: `skippedPath` would drop their files anyway. */
export const SKIPPED_DIRS = new Set([".git", "node_modules", "__MACOSX"]);

/**
 * The skills in a .zip, unpacked in the browser. One folder wrapping everything (as in a
 * GitHub or GitLab download) is taken as the root; the same files as a folder are skipped.
 */
export async function scanZip(bytes: Uint8Array<ArrayBuffer>, name: string, source: LocalSource): Promise<LocalScan> {
    const entries = unzip(bytes).filter(e => !skippedPath(e.path) && !/(^|\/)\.DS_Store$/.test(e.path));
    const tops = new Set(entries.map(e => (e.path.includes("/") ? e.path.split("/")[0] : "")));
    const wrapped = tops.size === 1 && !tops.has("");
    const root = wrapped ? [...tops][0] : name.replace(/\.zip$/i, "") || "archive";
    const files = new Map<string, File>();
    for (const e of entries) {
        if (e.size > LOCAL_FILE_MAX) continue;
        const rel = wrapped ? e.path.slice(root.length + 1) : e.path;
        files.set(rel, new File([await e.data()], rel.split("/").pop()!));
    }
    return scanFiles(root, source, files);
}

/* ---------- import from a link ---------- */

/** What the import box was given: a GitHub repo (scanned through its API) or any other https link. */
export type ImportTarget = { kind: "github"; ref: RepoRef } | { kind: "url"; url: string };

/**
 * `owner/repo` and github.com links go to the repo scan. Anything else with a host is a
 * link: GitLab blob/tree/repo links become their raw file or .zip download.
 */
export function parseImportInput(input: string): ImportTarget | null {
    const text = input.trim();
    // A GitHub owner has no dot, so a first segment with one is a host.
    const hasHost = /^https?:\/\//i.test(text) || /^[^/\s]+\.[^/\s]+\//.test(text);
    if (!hasHost) {
        const ref = parseRepoInput(text);
        return ref ? { kind: "github", ref } : null;
    }
    let url: URL;
    try {
        url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    } catch {
        return null;
    }
    if (url.protocol !== "https:") url.protocol = "https:";
    const host = url.hostname.replace(/^www\./, "");
    if (host === "github.com") {
        const ref = parseRepoInput(url.href);
        // A download link (/archive/, /releases/) is a file, not a repo to scan.
        if (ref && !/\/(archive|releases)\//.test(url.pathname)) return { kind: "github", ref };
        return { kind: "url", url: url.href };
    }
    const lab = url.pathname.match(/^\/(.+?)\/-\/(blob|tree)\/([^/]+)(?:\/(.*))?$/);
    if (lab) {
        const [, project, kind, ref, path = ""] = lab;
        if (kind === "blob") return { kind: "url", url: `${url.origin}/${project}/-/raw/${ref}/${path}` };
        const repo = project.split("/").pop()!;
        const zip = new URL(`${url.origin}/${project}/-/archive/${ref}/${repo}-${ref}.zip`);
        if (path) zip.searchParams.set("path", path.replace(/\/+$/, ""));
        return { kind: "url", url: zip.href };
    }
    if (host === "gitlab.com" && /^\/[^/]+\/[^/]+(\/[^/]+)*\/?$/.test(url.pathname) && !url.pathname.includes("/-/") && !/\.\w+$/.test(url.pathname)) {
        const project = url.pathname.replace(/^\/|\/$/g, "");
        const repo = project.split("/").pop()!;
        return { kind: "url", url: `${url.origin}/${project}/-/archive/HEAD/${repo}-HEAD.zip` };
    }
    return { kind: "url", url: url.href };
}

/** The most bytes read from a link. */
export const URL_FETCH_MAX = 10_000_000;

async function readCapped(res: Response): Promise<Uint8Array<ArrayBuffer>> {
    if (Number(res.headers.get("content-length") ?? 0) > URL_FETCH_MAX) throw new Error("That link is over 10 MB. Link just the skill folder or its SKILL.md.");
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.length > URL_FETCH_MAX) throw new Error("That link is over 10 MB. Link just the skill folder or its SKILL.md.");
    return buf;
}

/** Hosts the page may fetch itself: keep in step with `connect-src` in public/_headers. */
const DIRECT_HOSTS = new Set(["raw.githubusercontent.com"]);

/**
 * A link's bytes: straight from the browser for hosts the CSP allows, else through this
 * site's /api/fetch, which only relays public https files.
 */
async function fetchLink(url: string): Promise<Uint8Array<ArrayBuffer>> {
    if (DIRECT_HOSTS.has(new URL(url).hostname)) {
        try {
            const res = await fetch(url, { credentials: "omit" });
            if (res.ok) return readCapped(res);
            if (res.status === 404 || res.status === 410) throw new Error(`Nothing at that link (${res.status}). Check it opens in a private window.`);
        } catch (err) {
            if (err instanceof Error && !(err instanceof TypeError)) throw err; // TypeError: offline; try the relay
        }
    }
    let res: Response;
    try {
        res = await fetch(`/api/fetch?url=${encodeURIComponent(url)}`, { credentials: "omit" });
    } catch {
        throw new Error("Couldn't reach that link. Check your connection.");
    }
    if (!res.ok) {
        const msg = res.headers.get("content-type")?.includes("json") ? ((await res.json().catch(() => null)) as { error?: string } | null)?.error : null;
        throw new Error(msg ?? "That site doesn't let other pages read its files. Download it and pick the .zip instead.");
    }
    return readCapped(res);
}

/**
 * The skills behind a link to a .zip or to a SKILL.md (or other Markdown with frontmatter).
 * Throws an Error with a readable message.
 */
export async function scanUrl(url: string): Promise<LocalScan> {
    const u = new URL(url);
    const source: LocalSource = { kind: "url", label: `from ${u.hostname.replace(/^www\./, "")}` };
    const bytes = await fetchLink(url);
    const segs = u.pathname.split("/").filter(Boolean).map(s => decodeURIComponent(s));
    const last = segs[segs.length - 1] ?? u.hostname;
    if (isZip(bytes)) return scanZip(bytes, last, source);
    if (bytes.includes(0)) throw new Error("That link is a binary file, not a SKILL.md or a .zip.");
    const md = new TextDecoder().decode(bytes).replace(/^\uFEFF/, "");
    if (/^\s*<(!doctype|html)/i.test(md)) throw new Error("That link is a web page. Link the raw SKILL.md (or a .zip of the skill folder) instead.");
    if (!/^---\r?\n/.test(md) && !/\.(md|markdown)$/i.test(last)) throw new Error("That link isn't a SKILL.md (no frontmatter) or a .zip.");
    // ".../my-skill/SKILL.md" → my-skill
    const root = (/^SKILL\.md$/i.test(last) ? segs[segs.length - 2] : last.replace(/\.(md|markdown)$/i, "")) || u.hostname;
    return scanFiles(root, source, new Map([["SKILL.md", new File([bytes], "SKILL.md")]]));
}

/** The files of one skill from a local folder, as .zip entries under `<name>/`. */
export async function localFiles(scan: LocalScan, found: FoundSkill, name: string): Promise<ZipEntry[]> {
    return Promise.all(
        found.paths.map(async rel => {
            const file = scan.files.get(found.dir ? `${found.dir}/${rel}` : rel)!;
            return { path: `${name}/${rel}`, data: new Uint8Array(await file.arrayBuffer()) };
        })
    );
}

/* ---------- bulk import ---------- */

export type BulkRow = { found: FoundSkill; draft: SkillDraft; issues: Issue[] };

/** Each scanned skill as a draft, with what would stop it being accepted. */
export function bulkRows(scan: ScanResult, taken: string[]): BulkRow[] {
    return scan.skills.map(found => {
        const draft = fromSkillMd(found.md, found.folder);
        // an imported body stands in for purpose / workflow, so only those checks matter here
        return { found, draft, issues: validate(draft, taken, scan.ref.owner) };
    });
}

/**
 * Every file of the chosen skills, read from raw.githubusercontent and laid out as
 * `<owner>/<name>/<file>` (the folders to drop into `.agents/skills/`). Files over 1 MB are skipped.
 */
export async function bulkFiles(scan: ScanResult, rows: BulkRow[], onProgress?: (done: number, total: number) => void): Promise<ZipEntry[]> {
    const jobs = rows.flatMap(r => r.found.paths.map(rel => ({ name: `${scan.ref.owner}/${r.draft.name}`, src: r.found.dir ? `${r.found.dir}/${rel}` : rel, rel })));
    let done = 0;
    const out = await Promise.all(
        jobs.map(async j => {
            const res = await fetch(`${scan.raw}/${j.src.split("/").map(encodeURIComponent).join("/")}`);
            onProgress?.(++done, jobs.length);
            if (!res.ok) return null;
            const data = new Uint8Array(await res.arrayBuffer());
            return data.length > 1_000_000 ? null : ({ path: `${j.name}/${j.rel}`, data } as ZipEntry);
        })
    );
    return out.filter((f): f is ZipEntry => f !== null);
}
