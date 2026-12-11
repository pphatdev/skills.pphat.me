import { configured, json, openSession, type Ctx } from "../../_shared/github";

/** GET /api/github/me: whether sign-in is available, and who is signed in. Never returns the token. */
export async function onRequestGet({ request, env }: Ctx): Promise<Response> {
    if (!configured(env)) return json({ available: false, login: null });
    const s = await openSession(request, env.SESSION_SECRET);
    return json({ available: true, login: s?.login ?? null });
}
