import { SESSION_COOKIE, SESSION_SECONDS, STATE_COOKIE, USER_AGENT, clearCookie, configured, readCookie, sameString, seal, setCookie, type Ctx } from "../../_shared/github";

/**
 * A tiny page for the sign-in window: it tells the /submit tab (through localStorage,
 * since Cross-Origin-Opener-Policy cuts `window.opener` after the trip to github.com)
 * and closes itself. Opened as a normal tab, it links back to /submit.
 */
function page(ok: boolean, message: string): string {
    const signal = ok ? `try{localStorage.setItem("skills.pphat.me:gh-signed-in",String(Date.now()))}catch(e){}window.close();` : "";
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${ok ? "Signed in" : "Sign-in failed"} | Agent Skills</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0c1014;color:#eef2f5;font:14px/1.6 ui-monospace,monospace}main{max-width:28rem;padding:2rem;border:1px solid #262f38}a{color:#34d399}</style></head><body><main><p>${message}</p><p><a href="/submit">back to submit →</a></p></main><script>${signal}</script></body></html>`;
}

const html = (body: string, status: number, cookies: string[]) => {
    const headers = new Headers({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    for (const c of cookies) headers.append("Set-Cookie", c);
    return new Response(body, { status, headers });
};

/** GET /api/github/callback: swap the code for a user token, then seal it into the session cookie. */
export async function onRequestGet({ request, env }: Ctx): Promise<Response> {
    const fail = (msg: string, status = 400) => html(page(false, msg), status, [clearCookie(STATE_COOKIE)]);
    if (!configured(env)) return fail("Sign in with GitHub isn't set up on this site.", 501);

    const url = new URL(request.url);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state") ?? "";
    const expected = readCookie(request, STATE_COOKIE) ?? "";
    if (url.searchParams.get("error")) return fail("GitHub sign-in was cancelled.");
    if (!code || !expected || !sameString(state, expected)) return fail("This sign-in link expired or didn't start here. Try again from the submit page.");

    const res = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json", "User-Agent": USER_AGENT },
        body: JSON.stringify({ client_id: env.GITHUB_APP_CLIENT_ID, client_secret: env.GITHUB_APP_CLIENT_SECRET, code, redirect_uri: new URL("/api/github/callback", request.url).toString() }),
    });
    const tok = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number };
    if (!tok.access_token) return fail("GitHub didn't accept the sign-in. Try again.", 502);

    const user = await fetch("https://api.github.com/user", {
        headers: { Authorization: `Bearer ${tok.access_token}`, Accept: "application/vnd.github+json", "User-Agent": USER_AGENT, "X-GitHub-Api-Version": "2022-11-28" },
    });
    const me = (await user.json().catch(() => ({}))) as { login?: string };
    if (!user.ok || !me.login) return fail("Couldn't read your GitHub account. Try again.", 502);

    const seconds = Math.min(SESSION_SECONDS, tok.expires_in ?? SESSION_SECONDS);
    const sealed = await seal({ token: tok.access_token, login: me.login, exp: Date.now() + seconds * 1000 }, env.SESSION_SECRET);
    return html(page(true, `Signed in as @${me.login}. You can close this window and submit your skill.`), 200, [clearCookie(STATE_COOKIE), setCookie(SESSION_COOKIE, sealed, seconds)]);
}
