import { STATE_COOKIE, configured, json, randomToken, setCookie, type Ctx } from "../../_shared/github";

/** GET /api/github/login: send the submitter to GitHub to authorise the App. */
export async function onRequestGet({ request, env }: Ctx): Promise<Response> {
    if (!configured(env)) return json({ error: "Sign in with GitHub isn't set up on this site." }, 501);
    const state = randomToken();
    const url = new URL("https://github.com/login/oauth/authorize");
    url.searchParams.set("client_id", env.GITHUB_APP_CLIENT_ID);
    url.searchParams.set("redirect_uri", new URL("/api/github/callback", request.url).toString());
    url.searchParams.set("state", state);
    return new Response(null, {
        status: 302,
        headers: { Location: url.toString(), "Set-Cookie": setCookie(STATE_COOKIE, state, 600), "Cache-Control": "no-store" },
    });
}
