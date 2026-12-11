import { fitInk, getBrandColor } from "./brand";

/**
 * Build-time access to the pphatdev/skills registry for the /skills page.
 * Reads the repo tree once (GitHub API), then each `SKILL.md` from raw.githubusercontent,
 * mirroring how the CLI discovers skills: `.agents/skills/<owner>/<skill>/SKILL.md`, where the
 * owner folder is the author's GitHub handle (a flat `.agents/skills/<skill>/` still reads).
 */

export const SKILLS_REPO = "pphatdev/skills";
export const SKILLS_BRANCH = "master";
const SKILLS_DIR = ".agents/skills";
const RAW_BASE = `https://raw.githubusercontent.com/${SKILLS_REPO}/${SKILLS_BRANCH}`;
export const SKILLS_TREE_URL = `https://github.com/${SKILLS_REPO}/tree/${SKILLS_BRANCH}/${SKILLS_DIR}`;

/** Grouping from the skill's `Category:` line; skills without one land in "general". */
export const SKILL_CATEGORIES = ["design", "development", "testing", "documentation", "rules", "general"] as const;
export type SkillCategory = (typeof SKILL_CATEGORIES)[number];

export type Skill = {
    name: string;
    /** GitHub handle of the folder the skill lives under; null for a flat (legacy) skill. */
    owner: string | null;
    /** `owner/name`, or `name` for a flat skill: how it's linked and picked with `--skill`. */
    id: string;
    description: string;
    /** Shows up as a slash command in agents that support it (`user-invocable: true`). */
    invocable: boolean;
    category: SkillCategory;
    /** Text after the category, e.g. "Troubleshooting" from "Development (Engineering) - Troubleshooting". */
    role: string | null;
    /** H1 of the SKILL.md body, falling back to the name. */
    title: string;
    /** Paths relative to the skill folder, SKILL.md first. */
    files: string[];
    /** Folder under `.agents/skills/`: `owner/name` (or a flat skill's own folder). */
    folder: string;
    /** Source folder on GitHub. */
    url: string;
};

/**
 * Agents the CLI can install into (`SUPPORTED_AGENTS` in @pphatdev/registry), with the
 * project folder each one reads skills from. Keep in step with the CLI.
 * `logo` is the agent's Simple Icons slug, set only where Simple Icons has the real mark.
 */
export const SKILL_AGENTS: { id: string; name: string; dir: string; logo?: string }[] = [
    { id: "claude", name: "Claude Code", dir: ".claude/skills", logo: "claudecode" },
    { id: "cursor", name: "Cursor", dir: ".cursor/skills", logo: "cursor" },
    { id: "copilot", name: "GitHub Copilot", dir: ".github/skills", logo: "githubcopilot" },
    { id: "codex", name: "Codex", dir: ".codex/skills" },
    { id: "gemini", name: "Gemini CLI", dir: ".gemini/skills", logo: "googlegemini" },
    { id: "windsurf", name: "Windsurf", dir: ".windsurf/skills", logo: "windsurf" },
    { id: "cline", name: "Cline", dir: ".cline/skills", logo: "cline" },
    { id: "roo", name: "Roo Code", dir: ".roo/skills" },
    { id: "opencode", name: "OpenCode", dir: ".opencode/skills", logo: "opencode" },
    { id: "zed", name: "Zed", dir: ".zed/skills", logo: "zedindustries" },
    { id: "amp", name: "Amp", dir: ".amp/skills" },
    { id: "augment", name: "Augment", dir: ".augment/skills" },
    { id: "droid", name: "Droid", dir: ".droid/skills" },
    { id: "aider-desk", name: "AiderDesk", dir: ".aider-desk/skills" },
    { id: "autohand", name: "Autohand Code CLI", dir: ".autohand/skills" },
    { id: "bob", name: "IBM Bob", dir: ".bob/skills" },
    { id: "codearts", name: "CodeArts Agent", dir: ".codeartsdoer/skills" },
    { id: "openclaw", name: "OpenClaw", dir: "skills" },
    { id: "agent", name: "Universal Agent", dir: ".agent/skills" },
];

/** Minimal YAML frontmatter reader: `key: value`, quoted values, and `>`/`|` block scalars. */
export function parseFrontmatter(md: string): Record<string, string> {
    const m = md.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (!m) return {};
    const out: Record<string, string> = {};
    const lines = m[1].split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
        const kv = lines[i].match(/^([A-Za-z][\w-]*):\s*(.*)$/);
        if (!kv) continue;
        const [, key, raw] = kv;
        let value = raw.trim();
        if (/^[>|][+-]?$/.test(value)) {
            const block: string[] = [];
            while (i + 1 < lines.length && (/^\s+\S/.test(lines[i + 1]) || lines[i + 1].trim() === "")) block.push(lines[++i].trim());
            value = raw.trim().startsWith(">") ? block.filter(Boolean).join(" ") : block.join("\n").trim();
        } else if (/^(["']).*\1$/.test(value)) {
            value = value.slice(1, -1);
        }
        out[key] = value;
    }
    return out;
}

function readCategory(body: string): { category: SkillCategory; role: string | null } {
    const line = body.match(/^Category:\s*(.+)$/im)?.[1]?.trim();
    if (!line) return { category: "general", role: null };
    const head = line.split(/[\s(]/)[0].toLowerCase();
    const category = (SKILL_CATEGORIES as readonly string[]).includes(head) ? (head as SkillCategory) : "general";
    const role = line.split(/\s+-\s+/)[1]?.trim() || null;
    return { category, role };
}

async function fetchText(url: string, init?: RequestInit): Promise<string | null> {
    try {
        const res = await fetch(url, { cache: "force-cache", ...init });
        return res.ok ? await res.text() : null;
    } catch {
        return null;
    }
}

/**
 * Every file path in the repo, or [] when GitHub can't be reached. On Cloudflare Pages
 * (CF_PAGES=1) an empty tree fails the build instead, so a rate-limited build never
 * replaces the live catalog with an empty one.
 */
async function getTree(): Promise<string[]> {
    const headers: Record<string, string> = { Accept: "application/vnd.github+json" };
    if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    const text = await fetchText(`https://api.github.com/repos/${SKILLS_REPO}/git/trees/${SKILLS_BRANCH}?recursive=1`, { headers });
    let paths: string[] = [];
    try {
        const data = text ? (JSON.parse(text) as { tree?: { path?: unknown; type?: unknown }[] }) : null;
        paths = (data?.tree ?? []).filter(t => t.type === "blob" && typeof t.path === "string").map(t => t.path as string);
    } catch {
        /* handled below */
    }
    if (!paths.length && process.env.CF_PAGES === "1") throw new Error(`Couldn't list ${SKILLS_REPO} from the GitHub API (rate limit?). Set GITHUB_TOKEN in the Pages build settings.`);
    return paths;
}


const NAME_RE = /^[a-z0-9][a-z0-9-]*$/;
const OWNER_RE = /^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$/;

/**
 * Skill folders under `.agents/skills/` from the repo's file list: `<owner>/<skill>/` with a
 * SKILL.md, or a flat `<skill>/` one. Each file goes to the folder it sits in.
 */
export function skillFolders(paths: string[], prefix = `${SKILLS_DIR}/`): Map<string, string[]> {
    const rels = paths.filter(p => p.startsWith(prefix)).map(p => p.slice(prefix.length));
    const roots = new Set<string>();
    for (const rel of rels) {
        const segs = rel.split("/");
        if (segs.some(seg => !seg || seg.startsWith("."))) continue;
        if (segs.length === 2 && segs[1] === "SKILL.md") roots.add(segs[0]);
        else if (segs.length === 3 && segs[2] === "SKILL.md" && OWNER_RE.test(segs[0])) roots.add(`${segs[0]}/${segs[1]}`);
    }
    // a flat skill's own subfolders aren't skills of an owner named after it
    for (const r of [...roots]) if (r.includes("/") && roots.has(r.split("/")[0])) roots.delete(r);
    const byFolder = new Map<string, string[]>([...roots].map(r => [r, []]));
    for (const rel of rels) {
        const segs = rel.split("/");
        const root = roots.has(`${segs[0]}/${segs[1]}`) ? `${segs[0]}/${segs[1]}` : roots.has(segs[0]) ? segs[0] : null;
        if (root) byFolder.get(root)!.push(rel.slice(root.length + 1));
    }
    return byFolder;
}

let skillsPromise: Promise<Skill[]> | null = null;

/** Every installable skill in pphatdev/skills, sorted by name, then owner. */
export function getSkills(): Promise<Skill[]> {
    skillsPromise ??= (async () => {
        const prefix = `${SKILLS_DIR}/`;
        const skills = await Promise.all(
            [...skillFolders(await getTree(), prefix)].map(async ([folder, files]): Promise<Skill> => {
                const md = (await fetchText(`${RAW_BASE}/${prefix}${folder}/SKILL.md`)) ?? "";
                const fm = parseFrontmatter(md);
                const [first, second] = folder.split("/");
                const owner = second ? first : null;
                const leaf = second ?? first;
                const name = NAME_RE.test(fm.name ?? "") ? fm.name : leaf;
                const body = md.replace(/^---[\s\S]*?\n---/, "");
                return {
                    name,
                    owner,
                    id: owner ? `${owner}/${name}` : name,
                    description: fm.description ?? "",
                    invocable: fm["user-invocable"] === "true",
                    ...readCategory(body),
                    title: body.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? name,
                    files: ["SKILL.md", ...files.filter(f => f !== "SKILL.md").sort()],
                    folder,
                    url: `https://github.com/${SKILLS_REPO}/tree/${SKILLS_BRANCH}/${prefix}${folder}`,
                };
            })
        );
        return skills.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
    })();
    return skillsPromise;
}

/** On-site path of a skill's detail page, from its id (`owner/name`). */
export const skillPath = (id: string) => `/skills/${id}`;

/** One skill by owner and name, or undefined. */
export async function getSkill(owner: string, name: string): Promise<Skill | undefined> {
    return (await getSkills()).find(s => s.owner === owner && s.name === name);
}

/** The SKILL.md body (frontmatter removed) of a skill; "" when it can't be fetched. */
export async function getSkillBody(skill: Skill): Promise<string> {
    const md = (await fetchText(`${RAW_BASE}/${SKILLS_DIR}/${skill.folder}/SKILL.md`)) ?? "";
    return md.replace(/^---[\s\S]*?\n---\r?\n?/, "").trim();
}

/**
 * Every file of a skill as `.zip` entries under `<name>/`, read from raw.githubusercontent at
 * build time; null when any file can't be read (so a partial zip is never published).
 */
export async function getSkillZipEntries(skill: Skill): Promise<{ path: string; data: Uint8Array }[] | null> {
    const entries = await Promise.all(
        skill.files.map(async f => {
            try {
                const res = await fetch(`${RAW_BASE}/${SKILLS_DIR}/${skill.folder}/${f.split("/").map(encodeURIComponent).join("/")}`, { cache: "force-cache" });
                return res.ok ? { path: `${skill.name}/${f}`, data: new Uint8Array(await res.arrayBuffer()) } : null;
            } catch {
                return null;
            }
        })
    );
    return entries.every(e => e !== null) ? (entries as { path: string; data: Uint8Array }[]) : null;
}

/* ---------- install counts ---------- */

/**
 * Installs counted by skills.sh (its `npx skills` CLI), by skill id, read at build time.
 * skills.sh keys them by bare name, so a count goes to a skill only when one owner has that
 * name. Installs through `pphat` are counted by this site's own /api/stats instead.
 */
export async function getSkillsShInstalls(): Promise<Map<string, number>> {
    const out = new Map<string, number>();
    const text = await fetchText(`https://skills.sh/api/search?q=${encodeURIComponent(SKILLS_REPO)}`, { headers: { Accept: "application/json" } });
    let rows: { source?: unknown; skillId?: unknown; installs?: unknown }[] = [];
    try {
        rows = text ? ((JSON.parse(text) as { skills?: typeof rows }).skills ?? []) : [];
    } catch {
        return out;
    }
    const skills = await getSkills();
    for (const r of rows) {
        if (r.source !== SKILLS_REPO || typeof r.skillId !== "string" || typeof r.installs !== "number" || r.installs <= 0) continue;
        const named = skills.filter(s => s.name === r.skillId);
        if (named.length === 1) out.set(named[0].id, r.installs);
    }
    return out;
}

/* ---------- agent logos ---------- */

/** Simple Icons (CC0) marks, pinned to the same major as the brand-colour data in lib/icons. */
const SIMPLE_ICONS_SVG = "https://cdn.jsdelivr.net/npm/simple-icons@16/icons";

/**
 * Each agent's logo as a data URI for a CSS mask (so it takes any colour and no SVG markup is
 * injected), keyed by agent id. Agents without a logo, or whose fetch fails, are left out.
 */
export async function getAgentLogos(): Promise<Map<string, string>> {
    const entries = await Promise.all(
        SKILL_AGENTS.filter(a => a.logo).map(async a => {
            const svg = await fetchText(`${SIMPLE_ICONS_SVG}/${a.logo}.svg`);
            const uri: string = `data:image/svg+xml;base64,${Buffer.from(svg ?? "").toString("base64")}`;
            return svg?.trimStart().startsWith("<svg") ? ([a.id, uri] as [string, string]) : null;
        })
    );
    return new Map(entries.filter((e): e is [string, string] => e !== null));
}

/** Page background in each theme (--background), to pick a logo ink that clears 3:1. */
const SURFACE = { light: "#FCFDFC", dark: "#0C0F13" };

export type AgentBrand = (typeof SKILL_AGENTS)[number] & {
    /** Logo data URI for a mask, or null when no mark is published. */
    mark: string | null;
    brand: string | null;
    /** Ink for the logo on the light / dark page background (brand colour when it clears 3:1). */
    light: string;
    dark: string;
};

let brandsPromise: Promise<AgentBrand[]> | null = null;

/** Every agent with its logo and per-theme ink, for the targets table and the hero schematic. */
export function getAgentBrands(): Promise<AgentBrand[]> {
    brandsPromise ??= (async () => {
        const logos = await getAgentLogos();
        return Promise.all(
            SKILL_AGENTS.map(async a => {
                const brand = a.logo ? await getBrandColor(a.logo) : null;
                return { ...a, mark: logos.get(a.id) ?? null, brand, light: fitInk(SURFACE.light, brand).ink, dark: fitInk(SURFACE.dark, brand).ink };
            })
        );
    })();
    return brandsPromise;
}
