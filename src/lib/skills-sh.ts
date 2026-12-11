/**
 * The skills.sh directory: skills from other repos, as listed on https://skills.sh.
 *
 * skills.sh has no listing endpoint, only search (`/api/search?q=&limit=`, at most 200
 * results, no paging), so the directory is the union of one search per topic below,
 * deduped by id and ranked by installs. It is fetched once at build time; nothing is
 * copied into this catalog.
 */
export type ExternalSkill = {
    /** `owner/repo/skillId`, as skills.sh gives it. */
    id: string;
    /** GitHub `owner/repo` the skill installs from. */
    source: string;
    skillId: string;
    name: string;
    installs: number;
};

const API = "https://skills.sh/api/search";
const LIMIT = 200;
const CONCURRENCY = 6;
/** How many skills the directory keeps, most installed first. */
export const DIRECTORY_SIZE = 1000;

/** One search each; broad enough to reach the popular repos in every area. */
const TOPICS = [
    "react", "next", "vue", "svelte", "angular", "typescript", "javascript", "python", "go", "rust",
    "java", "kotlin", "swift", "php", "laravel", "ruby", "rails", "node", "api", "test",
    "testing", "debug", "review", "refactor", "git", "github", "docs", "documentation", "writing", "design",
    "ui", "ux", "css", "tailwind", "figma", "frontend", "backend", "database", "sql", "postgres",
    "supabase", "docker", "kubernetes", "aws", "cloud", "cloudflare", "deploy", "ci", "security", "auth",
    "performance", "accessibility", "seo", "marketing", "data", "analytics", "ml", "ai", "llm", "agent",
    "mcp", "prompt", "pdf", "excel", "word", "slides", "browser", "automation", "mobile", "ios",
    "android", "flutter", "expo", "game", "blockchain", "web3", "product", "planning", "prd", "issue",
    "code", "skill",
];

/* Values from skills.sh end up in links and in a shell command to copy: only plain GitHub names pass. */
const SOURCE_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;
const SKILL_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

async function search(q: string): Promise<unknown[]> {
    try {
        const res = await fetch(`${API}?q=${encodeURIComponent(q)}&limit=${LIMIT}`, {
            cache: "force-cache",
            headers: { Accept: "application/json", "User-Agent": "skills.pphat.me-build" },
            signal: AbortSignal.timeout(15_000),
        });
        if (!res.ok) return [];
        const body = (await res.json()) as { skills?: unknown };
        return Array.isArray(body.skills) ? body.skills : [];
    } catch {
        return [];
    }
}

/** A row from skills.sh, or null when any field is missing or not a plain name. */
export function toExternalSkill(row: unknown): ExternalSkill | null {
    if (!row || typeof row !== "object") return null;
    const { source, skillId, name, installs } = row as Record<string, unknown>;
    if (typeof source !== "string" || !SOURCE_RE.test(source)) return null;
    if (typeof skillId !== "string" || !SKILL_RE.test(skillId)) return null;
    if (typeof installs !== "number" || !Number.isSafeInteger(installs) || installs <= 0) return null;
    const label = typeof name === "string" && name.trim() ? name.trim().slice(0, 120) : skillId;
    return { id: `${source}/${skillId}`, source, skillId, name: label, installs };
}

/** Merge search results: one entry per id (highest count wins), most installs first, capped. */
export function rankDirectory(rows: unknown[], size = DIRECTORY_SIZE): ExternalSkill[] {
    const byId = new Map<string, ExternalSkill>();
    for (const row of rows) {
        const s = toExternalSkill(row);
        if (!s) continue;
        const seen = byId.get(s.id.toLowerCase());
        if (!seen || seen.installs < s.installs) byId.set(s.id.toLowerCase(), s);
    }
    return [...byId.values()]
        .sort((a, b) => b.installs - a.installs || a.id.localeCompare(b.id))
        .slice(0, size);
}

let cached: Promise<ExternalSkill[]> | null = null;

/** The directory, or [] when skills.sh can't be reached (the page then says so). */
export function getSkillsShDirectory(): Promise<ExternalSkill[]> {
    cached ??= (async () => {
        const rows: unknown[] = [];
        const queue = [...TOPICS];
        await Promise.all(
            Array.from({ length: CONCURRENCY }, async () => {
                for (let q = queue.shift(); q !== undefined; q = queue.shift()) rows.push(...(await search(q)));
            })
        );
        return rankDirectory(rows);
    })();
    return cached;
}

export const skillsShUrl = (s: ExternalSkill) => `https://skills.sh/${s.source}/${s.skillId}`;
