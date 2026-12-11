import { SKILLS_BRANCH, SKILLS_REPO, getSkills, type Skill } from "./skills";

/**
 * Who wrote each skill, from `.agents/authors.json` in pphatdev/skills. The submission bot
 * writes it when it publishes a [New] or [Import] issue, and updates it for an approved
 * [Verify] claim. Entries are keyed by skill id (`owner/name`; a bare name in older files).
 * A skill with no entry belongs to the owner folder it lives under.
 */

const AUTHORS_URL = `https://raw.githubusercontent.com/${SKILLS_REPO}/${SKILLS_BRANCH}/.agents/authors.json`;
const REPO_OWNER = SKILLS_REPO.split("/")[0];
/** GitHub's rule for logins: letters, digits and single inner hyphens, at most 39. */
const LOGIN_RE = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;

export type Credit = {
    /** GitHub login of the author. */
    author: string;
    /** The author is proven: they submitted it themselves, own the source repo, or passed a [Verify]. */
    verified: boolean;
    /** Who opened the submission issue, when that's someone else. */
    submittedBy?: string;
    /** The submission issue in pphatdev/skills. */
    issue?: number;
    /** Where an import was copied from, pinned to the commit the bot checked. */
    source?: { repo: string; ref?: string; sha?: string; path?: string };
};

export type Author = { login: string; skills: Skill[]; verified: number };

type RawEntry = { author?: unknown; verified?: unknown; submittedBy?: unknown; issue?: unknown; source?: unknown };

let creditsPromise: Promise<Map<string, Credit>> | undefined;

/** Skill id → credit, for every skill in authors.json with a valid login. */
function getCreditMap(): Promise<Map<string, Credit>> {
    creditsPromise ??= (async () => {
        const map = new Map<string, Credit>();
        try {
            const res = await fetch(AUTHORS_URL, { cache: "force-cache" });
            if (!res.ok) return map;
            const data = (await res.json()) as Record<string, RawEntry>;
            for (const [name, e] of Object.entries(data ?? {})) {
                if (!e || typeof e.author !== "string" || !LOGIN_RE.test(e.author)) continue;
                const src = e.source as Credit["source"] | undefined;
                map.set(name, {
                    author: e.author,
                    verified: e.verified === true,
                    submittedBy: typeof e.submittedBy === "string" && LOGIN_RE.test(e.submittedBy) && e.submittedBy !== e.author ? e.submittedBy : undefined,
                    issue: typeof e.issue === "number" ? e.issue : undefined,
                    source: src && typeof src.repo === "string" && /^[\w.-]+\/[\w.-]+$/.test(src.repo) ? src : undefined,
                });
            }
        } catch {
            /* no file yet, or bad JSON: everyone falls back to the repo owner */
        }
        return map;
    })();
    return creditsPromise;
}

const creditOf = (credits: Map<string, Credit>, s: Skill): Credit => credits.get(s.id) ?? credits.get(s.name) ?? { author: s.owner ?? REPO_OWNER, verified: true };

/** The credit for one skill; its owner folder's handle when it has no entry. */
export async function getCredit(skill: Skill): Promise<Credit> {
    return creditOf(await getCreditMap(), skill);
}

/** Every author with at least one skill, most skills first. */
export async function getAuthors(): Promise<Author[]> {
    const [skills, credits] = await Promise.all([getSkills(), getCreditMap()]);
    const byLogin = new Map<string, Author>();
    for (const s of skills) {
        const c = creditOf(credits, s);
        const key = c.author.toLowerCase();
        const a = byLogin.get(key) ?? { login: c.author, skills: [], verified: 0 };
        a.skills.push(s);
        if (c.verified) a.verified++;
        byLogin.set(key, a);
    }
    return [...byLogin.values()].sort((a, b) => b.skills.length - a.skills.length || a.login.localeCompare(b.login));
}

export async function getAuthor(login: string): Promise<Author | undefined> {
    return (await getAuthors()).find(a => a.login.toLowerCase() === login.toLowerCase());
}

export const authorPath = (login: string) => `/authors/${login.toLowerCase()}`;
export const avatarUrl = (login: string, size = 96) => `https://avatars.githubusercontent.com/${login}?size=${size}`;
