import { SKILL_CATEGORIES, SKILLS_REPO, parseFrontmatter, type SkillCategory } from "./skills";
import type { ZipEntry } from "./zip";
import { skillFiles } from "./skill-files";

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

/** Problems that would stop the CLI or the catalog from reading the skill. */
export function validate(d: SkillDraft, taken: string[]): Issue[] {
    const out: Issue[] = [];
    if (!d.name) out.push({ field: "name", message: "Give the skill a name." });
    else if (!NAME_RE.test(d.name)) out.push({ field: "name", message: "Use lowercase letters, digits and hyphens, starting with a letter or digit." });
    else if (d.name.length > NAME_MAX) out.push({ field: "name", message: `Keep the name under ${NAME_MAX} characters.` });
    else if (taken.includes(d.name)) out.push({ field: "name", message: `"${d.name}" already exists in the catalog. Pick another name.` });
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
export const skillFilePath = (name: string) => `.agents/skills/${name || "my-skill"}/SKILL.md`;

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

/** [New]: the SKILL.md is pasted into the issue; the bot writes it to .agents/skills/<name>/. */
export function newIssueUrl(d: SkillDraft): string {
    const name = d.name || "my-skill";
    return issueUrl("1-new-skill.yml", { title: `[New]: ${name}`, name, skill: toSkillMd(d) });
}

/** The [New] form with no SKILL.md, for a skill too long to pass in a link. */
export function newIssueBlankUrl(name: string): string {
    const n = name || "my-skill";
    return issueUrl("1-new-skill.yml", { title: `[New]: ${n}`, name: n });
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

/* ---------- bulk import ---------- */

export type BulkRow = { found: FoundSkill; draft: SkillDraft; issues: Issue[] };

/** Each scanned skill as a draft, with what would stop it being accepted. */
export function bulkRows(scan: ScanResult, taken: string[]): BulkRow[] {
    return scan.skills.map(found => {
        const draft = fromSkillMd(found.md, found.folder);
        // an imported body stands in for purpose / workflow, so only those checks matter here
        return { found, draft, issues: validate(draft, taken) };
    });
}

/**
 * Every file of the chosen skills, read from raw.githubusercontent and laid out as
 * `<name>/<file>` (the folders to drop into `.agents/skills/`). Files over 1 MB are skipped.
 */
export async function bulkFiles(scan: ScanResult, rows: BulkRow[], onProgress?: (done: number, total: number) => void): Promise<ZipEntry[]> {
    const jobs = rows.flatMap(r => r.found.paths.map(rel => ({ name: r.draft.name, src: r.found.dir ? `${r.found.dir}/${rel}` : rel, rel })));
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
