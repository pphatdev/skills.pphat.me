/**
 * Anonymous install and download counts for catalog skills, kept in Turso (libSQL).
 *
 * Stored: one row per (skill id, kind) with a running total. Nothing about who installed
 * or downloaded is kept. To stop one machine counting the same skill over and over, a
 * SHA-256 of (IP, skill, kind) is held in Cloudflare's edge cache for DEDUPE_SECONDS and
 * then expires; it never reaches the database.
 *
 * Secrets (Cloudflare Pages → Settings → Variables, or .dev.vars locally):
 *   TURSO_DATABASE_URL  libsql://<db>-<org>.turso.io (http://127.0.0.1:8080 for `turso dev`)
 *   TURSO_AUTH_TOKEN    a database token (`turso db tokens create <db>`); empty for `turso dev`
 * Schema: migrations/0001_counts.sql. Binding: ASSETS (the static site).
 *
 * Talks to Turso's HTTP API (`/v2/pipeline`) with fetch, so the functions need no client library.
 */

export type Env = { TURSO_DATABASE_URL?: string; TURSO_AUTH_TOKEN?: string; ASSETS: { fetch(input: Request | string): Promise<Response> } };
export type Ctx<P extends string = never> = { request: Request; env: Env; params: Record<P, string>; waitUntil(p: Promise<unknown>): void };

export type Kind = "install" | "download";
export type Counts = Record<string, { install: number; download: number }>;

/** A libSQL value as the HTTP API sends it (integers come as strings). */
type Value = { type: "null" } | { type: "integer" | "text" | "float"; value: string | number };
type Stmt = { sql: string; args?: Value[] };
type Result = { cols: { name: string }[]; rows: Value[][] };

const text = (value: string): Value => ({ type: "text", value });

/** The database's HTTP endpoint, or null when it isn't configured. */
function endpoint(env: Env): string | null {
    const url = env.TURSO_DATABASE_URL?.trim();
    if (!url) return null;
    return `${url.replace(/^libsql:\/\//, "https://").replace(/\/+$/, "")}/v2/pipeline`;
}

/** Runs statements in one round trip (as a single batch); throws on any error. */
async function execute(env: Env, stmts: Stmt[]): Promise<Result[]> {
    const url = endpoint(env);
    if (!url) throw new Error("TURSO_DATABASE_URL isn't set.");
    const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(env.TURSO_AUTH_TOKEN ? { Authorization: `Bearer ${env.TURSO_AUTH_TOKEN}` } : {}) },
        body: JSON.stringify({ requests: [...stmts.map(stmt => ({ type: "execute", stmt })), { type: "close" }] }),
    });
    if (!res.ok) throw new Error(`Turso answered ${res.status}.`);
    const data = (await res.json()) as { results: ({ type: "ok"; response: { type: string; result?: Result } } | { type: "error"; error: { message: string } })[] };
    return data.results.slice(0, stmts.length).map(r => {
        if (r.type === "error") throw new Error(r.error.message);
        return r.response.result ?? { cols: [], rows: [] };
    });
}

export const DEDUPE_SECONDS = 600;
const ID_RE = /^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers } });

/** Skill ids in the deployed catalog (the static /skills.json the build writes). */
export async function catalogIds(request: Request, env: Env): Promise<Set<string>> {
    const res = await env.ASSETS.fetch(new URL("/skills.json", request.url).href);
    if (!res.ok) return new Set();
    const data = (await res.json()) as { skills?: { id?: unknown }[] };
    return new Set((data.skills ?? []).map(s => s.id).filter((id): id is string => typeof id === "string" && ID_RE.test(id)));
}

const sha256 = async (text: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, "0")).join("");

/**
 * The ids from `ids` not counted for this caller in the last DEDUPE_SECONDS, marked as
 * counted now. Uses the edge cache only (per data centre, expires on its own).
 */
async function firstSightings(request: Request, kind: Kind, ids: string[]): Promise<string[]> {
    const ip = request.headers.get("CF-Connecting-IP") ?? "";
    if (!ip || typeof caches === "undefined") return ids;
    const cache = (caches as unknown as { default: Cache }).default;
    const fresh: string[] = [];
    for (const id of ids) {
        const key = new Request(`https://dedupe.skills.pphat.me/${await sha256(`${ip}\n${kind}\n${id}`)}`);
        if (await cache.match(key)) continue;
        fresh.push(id);
        await cache.put(key, new Response("1", { headers: { "Cache-Control": `max-age=${DEDUPE_SECONDS}` } }));
    }
    return fresh;
}

/** Adds one to each skill's `kind` total (once per caller per window). Returns how many were counted. */
export async function count(request: Request, env: Env, kind: Kind, ids: string[]): Promise<number> {
    if (!endpoint(env) || !ids.length) return 0;
    const fresh = await firstSightings(request, kind, ids);
    if (!fresh.length) return 0;
    const sql = "INSERT INTO counts (skill, kind, n) VALUES (?, ?, 1) ON CONFLICT (skill, kind) DO UPDATE SET n = n + 1";
    await execute(env, fresh.map(id => ({ sql, args: [text(id), text(kind)] })));
    return fresh.length;
}

/** Every skill's totals. */
export async function readCounts(env: Env): Promise<Counts> {
    const out: Counts = {};
    if (!endpoint(env)) return out;
    const [{ rows }] = await execute(env, [{ sql: "SELECT skill, kind, n FROM counts" }]);
    for (const [skill, kind, n] of rows) {
        if (skill.type !== "text" || kind.type !== "text" || (kind.value !== "install" && kind.value !== "download")) continue;
        (out[String(skill.value)] ??= { install: 0, download: 0 })[kind.value] = n.type === "null" ? 0 : Number(n.value);
    }
    return out;
}
