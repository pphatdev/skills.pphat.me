import { USER_AGENT, json, type Ctx } from "../_shared/github";

/** The most bytes relayed for one link (matches URL_FETCH_MAX in the browser). */
const MAX_BYTES = 10_000_000;
const MAX_REDIRECTS = 5;

/**
 * Public https hosts only: no IP literals, no localhost or single-label names, no
 * non-default port. Workers can't reach private networks, but say no before trying.
 */
export function allowedUrl(raw: string): URL | null {
    let u: URL;
    try {
        u = new URL(raw);
    } catch {
        return null;
    }
    const host = u.hostname.toLowerCase();
    if (u.protocol !== "https:" || u.port || u.username || u.password) return null;
    if (!host.includes(".") || host.startsWith("[") || /^[\d.]+$/.test(host) || /^0x/i.test(host)) return null;
    if (/(^|\.)(localhost|local|internal|lan|home|arpa|test|invalid)$/.test(host)) return null;
    return u;
}

/**
 * GET /api/fetch?url=…: relay a public file (a SKILL.md or a .zip) for the import box when
 * its site doesn't allow other pages to read it (no CORS). Same-origin callers only; GET,
 * no cookies, at most 10 MB; the answer is always an opaque download, never a page.
 */
export async function onRequestGet({ request }: Ctx): Promise<Response> {
    if (request.headers.get("sec-fetch-site") !== "same-origin") return json({ error: "Only the import box on this site can use this." }, 403);
    let url = allowedUrl(new URL(request.url).searchParams.get("url") ?? "");
    if (!url) return json({ error: "Use a public https:// link." }, 400);

    let res: Response | null = null;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        try {
            res = await fetch(url.href, { redirect: "manual", headers: { "User-Agent": USER_AGENT, Accept: "*/*" } });
        } catch {
            return json({ error: "Couldn't reach that link." }, 502);
        }
        const to = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
        if (!to) break;
        url = allowedUrl(new URL(to, url).href);
        if (!url) return json({ error: "That link redirects somewhere that can't be read." }, 400);
        res = null;
    }
    if (!res) return json({ error: "That link redirects too many times." }, 508);
    if (!res.ok) return json({ error: res.status === 404 || res.status === 410 ? `Nothing at that link (${res.status}). Check it opens in a private window.` : `That site answered ${res.status}.` }, 502);
    if (Number(res.headers.get("content-length") ?? 0) > MAX_BYTES) return json({ error: "That link is over 10 MB. Link just the skill folder or its SKILL.md." }, 413);

    // Read with a cap: content-length can be missing or wrong.
    const reader = res.body?.getReader();
    const chunks: Uint8Array[] = [];
    let n = 0;
    while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        n += value.length;
        if (n > MAX_BYTES) {
            await reader.cancel();
            return json({ error: "That link is over 10 MB. Link just the skill folder or its SKILL.md." }, 413);
        }
        chunks.push(value);
    }
    const body = new Uint8Array(n);
    let at = 0;
    for (const c of chunks) {
        body.set(c, at);
        at += c.length;
    }
    return new Response(body, {
        headers: {
            "Content-Type": "application/octet-stream",
            "Content-Disposition": "attachment",
            "Content-Security-Policy": "default-src 'none'; sandbox",
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
        },
    });
}
