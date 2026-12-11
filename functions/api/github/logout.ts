import { SESSION_COOKIE, clearCookie, json, type Ctx } from "../../_shared/github";

/** POST /api/github/logout: drop the session cookie. */
export async function onRequestPost({ request }: Ctx): Promise<Response> {
    if (request.headers.get("Origin") !== new URL(request.url).origin) return json({ error: "Cross-site request refused." }, 403);
    return json({ ok: true }, 200, { "Set-Cookie": clearCookie(SESSION_COOKIE) });
}
