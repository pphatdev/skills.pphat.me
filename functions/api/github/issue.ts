import { SESSION_COOKIE, USER_AGENT, checkSubmission, clearCookie, configured, json, newIssueBody, openSession, repoOf, type Ctx } from "../../_shared/github";

/**
 * POST /api/github/issue { name, bundle, terms: true }: open the [New]: <name> issue in
 * pphatdev/skills as the signed-in submitter, the skill packed as a skill-bundle. The body
 * is built here in the issue form's format; the bot validates it like any other issue.
 */
export async function onRequestPost({ request, env }: Ctx): Promise<Response> {
    if (!configured(env)) return json({ error: "Sign in with GitHub isn't set up on this site." }, 501);
    // Same-origin only (the cookie is SameSite=Lax too, so this is a second lock).
    if (request.headers.get("Origin") !== new URL(request.url).origin) return json({ error: "Cross-site request refused." }, 403);
    if (!request.headers.get("Content-Type")?.startsWith("application/json")) return json({ error: "Send JSON." }, 415);
    if (Number(request.headers.get("Content-Length") ?? 0) > 80_000) return json({ error: "That's too big for an issue." }, 413);

    const session = await openSession(request, env.SESSION_SECRET);
    if (!session) return json({ error: "Sign in with GitHub first.", signin: true }, 401, { "Set-Cookie": clearCookie(SESSION_COOKIE) });

    const text = await request.text();
    if (text.length > 80_000) return json({ error: "That's too big for an issue." }, 413);
    let input: { name?: unknown; bundle?: unknown; terms?: unknown };
    try {
        input = JSON.parse(text);
    } catch {
        return json({ error: "Send JSON." }, 400);
    }
    const refused = checkSubmission(input.name, input.bundle, input.terms);
    if (refused) return json({ error: refused }, 422);
    const name = input.name as string;

    const res = await fetch(`https://api.github.com/repos/${repoOf(env)}/issues`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${session.token}`,
            Accept: "application/vnd.github+json",
            "Content-Type": "application/json",
            "User-Agent": USER_AGENT,
            "X-GitHub-Api-Version": "2022-11-28",
        },
        body: JSON.stringify({ title: `[New]: ${name}`, body: newIssueBody(name, input.bundle as string) }),
    });
    const data = (await res.json().catch(() => ({}))) as { html_url?: string; number?: number; message?: string };
    if (res.status === 401) return json({ error: "Your GitHub sign-in expired. Sign in again.", signin: true }, 401, { "Set-Cookie": clearCookie(SESSION_COOKIE) });
    if (!res.ok || !data.html_url) return json({ error: `GitHub refused the issue (${res.status}${data.message ? `: ${data.message}` : ""}).` }, 502);
    return json({ url: data.html_url, number: data.number, login: session.login }, 201);
}
