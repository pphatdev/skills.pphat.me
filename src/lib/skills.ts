import { fitInk, getBrandColor } from "./brand";

/**
 * Build-time access to the pphatdev/skills registry for the /skills page.
 * Reads the repo tree once (GitHub API), then each `SKILL.md` from raw.githubusercontent,
 * mirroring how the CLI discovers skills: every folder in `.agents/skills/` with a SKILL.md.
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
    /** Folder under `.agents/skills/` (usually the same as `name`). */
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

let skillsPromise: Promise<Skill[]> | null = null;

/** Every installable skill in pphatdev/skills, sorted by name. */
export function getSkills(): Promise<Skill[]> {
    skillsPromise ??= (async () => {
        const prefix = `${SKILLS_DIR}/`;
        const byFolder = new Map<string, string[]>();
        for (const path of await getTree()) {
            if (!path.startsWith(prefix)) continue;
            const [folder, ...rest] = path.slice(prefix.length).split("/");
            if (!folder || folder.startsWith(".") || rest.length === 0) continue;
            byFolder.set(folder, [...(byFolder.get(folder) ?? []), rest.join("/")]);
        }

        const skills = await Promise.all(
            [...byFolder].map(async ([folder, files]): Promise<Skill | null> => {
                if (!files.includes("SKILL.md")) return null;
                const md = (await fetchText(`${RAW_BASE}/${prefix}${folder}/SKILL.md`)) ?? "";
                const fm = parseFrontmatter(md);
                const name = /^[a-z0-9][a-z0-9-]*$/.test(fm.name ?? "") ? fm.name : folder;
                const body = md.replace(/^---[\s\S]*?\n---/, "");
                return {
                    name,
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
        return skills.filter((s): s is Skill => s !== null).sort((a, b) => a.name.localeCompare(b.name));
    })();
    return skillsPromise;
}

/** On-site path of a skill's detail page. */
export const skillPath = (name: string) => `/skills/${name}`;

/** One skill by name, or undefined. */
export async function getSkill(name: string): Promise<Skill | undefined> {
    return (await getSkills()).find(s => s.name === name);
}

/** The SKILL.md body (frontmatter removed) of a skill; "" when it can't be fetched. */
export async function getSkillBody(skill: Skill): Promise<string> {
    const md = (await fetchText(`${RAW_BASE}/${SKILLS_DIR}/${skill.folder}/SKILL.md`)) ?? "";
    return md.replace(/^---[\s\S]*?\n---\r?\n?/, "").trim();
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
