export const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://skills.pphat.me";
/** The registry site, home of the CLI docs, icons and blog. */
export const REGISTRY_URL = "https://registry.pphat.me";

/**
 * Cache option for build-time fetches (GitHub, registry data). A build fetches once
 * (`pnpm build` clears the fetch cache first). Under `next dev`, `force-cache` would
 * keep the first response until the server restarts, so dev refetches every 5 minutes.
 */
export const FETCH_CACHE: RequestInit = process.env.NODE_ENV === "development" ? { next: { revalidate: 300 } } : { cache: "force-cache" };

/**
 * Memoize a build-time loader so one build fetches once. Under `next dev` the module
 * outlives requests, so the result is dropped after a minute instead of being kept
 * (stale, or empty after a failed fetch) until the dev server restarts.
 */
export function buildOnce<T>(load: () => Promise<T>): () => Promise<T> {
    let pending: Promise<T> | null = null;
    let loadedAt = 0;
    return () => {
        if (!pending || (process.env.NODE_ENV === "development" && Date.now() - loadedAt > 60_000)) {
            loadedAt = Date.now();
            pending = load();
        }
        return pending;
    };
}

/**
 * Production builds (Cloudflare Pages and local `pnpm build` / `pages:deploy`) fail on missing
 * GitHub data instead of exporting an empty catalog that a deploy would publish. `next dev`
 * keeps going with what it has.
 */
export const STRICT_BUILD = process.env.NODE_ENV === "production";

/**
 * `fetch` with FETCH_CACHE for build-time GitHub data, retried (3 tries, 0.5s then 1.5s apart)
 * on a network error, 429 or 5xx, so one dropped connection doesn't fail a STRICT_BUILD.
 * Other statuses (401, 403, 404) come back at once: retrying won't change them.
 */
export async function buildFetch(url: string, init?: RequestInit): Promise<Response> {
    for (let attempt = 1; ; attempt++) {
        try {
            const res = await fetch(url, { ...FETCH_CACHE, ...init });
            if (attempt >= 3 || (res.status !== 429 && res.status < 500)) return res;
        } catch (err) {
            if (attempt >= 3) throw err;
        }
        await new Promise(r => setTimeout(r, attempt === 1 ? 500 : 1500));
    }
}
