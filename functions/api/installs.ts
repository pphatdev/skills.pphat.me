import { catalogIds, count, json, type Ctx } from "../_shared/stats";

/** The most skills one ping may count (pphatdev/skills holds a few dozen). */
const MAX_SKILLS = 100;

/**
 * POST /api/installs  {"skills": ["owner/name", ...]}
 *
 * Sent by the `pphat` CLI after it installs skills from pphatdev/skills (opt out with
 * DO_NOT_TRACK=1 or PPHAT_TELEMETRY=0; skipped in CI). Ids outside the catalog are ignored.
 */
export async function onRequestPost({ request, env }: Ctx): Promise<Response> {
    if (!request.headers.get("Content-Type")?.includes("application/json")) return json({ error: "Send JSON." }, 415);
    const raw = await request.text();
    if (raw.length > 16_384) return json({ error: "Too large." }, 413);
    let body: { skills?: unknown };
    try {
        body = JSON.parse(raw);
    } catch {
        return json({ error: "Invalid JSON." }, 400);
    }
    if (!Array.isArray(body.skills)) return json({ error: "`skills` must be an array of skill ids." }, 400);
    const known = await catalogIds(request, env);
    const ids = [...new Set(body.skills.filter((s): s is string => typeof s === "string" && known.has(s)))].slice(0, MAX_SKILLS);
    try {
        return json({ counted: await count(request, env, "install", ids) });
    } catch {
        return json({ error: "Counts are unavailable right now." }, 503);
    }
}
