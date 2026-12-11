/**
 * Sign in with GitHub, for submitting a skill too big for a prefilled issue link.
 *
 * A GitHub App installed only on pphatdev/skills with "Issues: write" authorises the
 * submitter (OAuth web flow). Its user token can open issues in that repo as them and
 * touch nothing else. The token is sealed (AES-GCM, SESSION_SECRET) into an HttpOnly
 * `__Host-` cookie, so there is no server-side storage.
 *
 * Secrets (Cloudflare Pages → Settings → Variables, or .dev.vars locally):
 *   GITHUB_APP_CLIENT_ID, GITHUB_APP_CLIENT_SECRET, SESSION_SECRET (32+ random chars)
 * Optional: SKILLS_REPO (default pphatdev/skills).
 */

export type Env = {
    GITHUB_APP_CLIENT_ID?: string;
    GITHUB_APP_CLIENT_SECRET?: string;
    SESSION_SECRET?: string;
    SKILLS_REPO?: string;
};

/** The shape of a Pages Function's context that these handlers use. */
export type Ctx = { request: Request; env: Env };

export const SESSION_COOKIE = "__Host-skills_gh";
export const STATE_COOKIE = "__Host-skills_gh_state";
/** GitHub user tokens from an App expire after 8 hours; the session never outlives that. */
export const SESSION_SECONDS = 8 * 60 * 60;
export const USER_AGENT = "skills.pphat.me";

export const repoOf = (env: Env) => env.SKILLS_REPO || "pphatdev/skills";

export function configured(env: Env): env is Required<Pick<Env, "GITHUB_APP_CLIENT_ID" | "GITHUB_APP_CLIENT_SECRET" | "SESSION_SECRET">> & Env {
    return !!env.GITHUB_APP_CLIENT_ID && !!env.GITHUB_APP_CLIENT_SECRET && (env.SESSION_SECRET?.length ?? 0) >= 32;
}

export function json(data: unknown, status = 200, headers: HeadersInit = {}): Response {
    return new Response(JSON.stringify(data), {
        status,
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
    });
}

/* ---------- cookies ---------- */

export function readCookie(request: Request, name: string): string | null {
    for (const part of (request.headers.get("Cookie") ?? "").split(";")) {
        const i = part.indexOf("=");
        if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
    }
    return null;
}

export const setCookie = (name: string, value: string, maxAge: number) => `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
export const clearCookie = (name: string) => setCookie(name, "", 0);

/* ---------- base64url ---------- */

export function toB64Url(bytes: Uint8Array): string {
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromB64Url(s: string): Uint8Array<ArrayBuffer> {
    const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(bin, c => c.charCodeAt(0));
}

export const randomToken = (bytes = 32) => toB64Url(crypto.getRandomValues(new Uint8Array(bytes)));

/** Equal strings, without stopping at the first difference. */
export function sameString(a: string, b: string): boolean {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
}

/* ---------- the sealed session ---------- */

export type Session = { token: string; login: string; exp: number };

async function key(secret: string): Promise<CryptoKey> {
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
    return crypto.subtle.importKey("raw", hash, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function seal(session: Session, secret: string): Promise<string> {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(secret), new TextEncoder().encode(JSON.stringify(session))));
    const out = new Uint8Array(iv.length + data.length);
    out.set(iv);
    out.set(data, iv.length);
    return toB64Url(out);
}

/** The session in the request's cookie, or null when it's missing, tampered with or expired. */
export async function openSession(request: Request, secret: string): Promise<Session | null> {
    const raw = readCookie(request, SESSION_COOKIE);
    if (!raw) return null;
    try {
        const bytes = fromB64Url(raw);
        const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.subarray(0, 12) }, await key(secret), bytes.subarray(12));
        const s = JSON.parse(new TextDecoder().decode(plain)) as Session;
        return typeof s.token === "string" && typeof s.login === "string" && s.exp > Date.now() ? s : null;
    } catch {
        return null;
    }
}

/* ---------- the [New] issue ---------- */

/** Mirrors the bot and the site: lowercase letters, digits and single hyphens. */
export const NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const BUNDLE_HEADER = "skill-bundle/1 gzip+base64";
/** GitHub caps an issue body at 65,536 characters; leave room for the form sections. */
export const BUNDLE_MAX = 64_000;
export const TERMS = "I wrote this skill (or have the right to submit it), and it can be published in pphatdev/skills under the MIT License.";

/**
 * The issue body exactly as the [New] issue form (1-new-skill.yml) writes it, which is
 * what the bot parses: `### Label` sections, the SKILL.md field rendered as markdown.
 */
export function newIssueBody(name: string, bundle: string): string {
    return ["### Skill name", "", name, "", "### SKILL.md", "", "```markdown", bundle, "```", "", "### Terms", "", `- [x] ${TERMS}`].join("\n");
}

/** Checks a submission from the page; returns the reason it's refused, or null. */
export function checkSubmission(name: unknown, bundle: unknown, terms: unknown): string | null {
    if (terms !== true) return "Tick the terms first.";
    if (typeof name !== "string" || name.length > 64 || !NAME_RE.test(name)) return "The skill name must be lowercase letters, digits and single hyphens.";
    if (typeof bundle !== "string" || !bundle.startsWith(`${BUNDLE_HEADER}\n`)) return "The skill must be sent as a skill-bundle.";
    if (bundle.length > BUNDLE_MAX) return `The packed skill is ${bundle.length} characters; an issue holds about ${BUNDLE_MAX}. Push it to a public repo and import it instead.`;
    if (!/^[A-Za-z0-9_-]+$/.test(bundle.slice(BUNDLE_HEADER.length + 1))) return "The skill-bundle isn't valid base64url.";
    return null;
}
