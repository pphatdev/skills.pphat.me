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
