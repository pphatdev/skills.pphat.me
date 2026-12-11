"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { Terminal } from "./ErrorSheet";

export type Destination = { path: string; label: string };

/** Edit distance, for "did you mean". Inputs are short slugs. */
function distance(a: string, b: string): number {
    const row = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
        let prev = row[0];
        row[0] = i;
        for (let j = 1; j <= b.length; j++) {
            const cur = row[j];
            row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
            prev = cur;
        }
    }
    return row[b.length];
}

/** Up to three destinations close to the missing path's last segment. */
export function suggest(path: string, all: Destination[]): Destination[] {
    const want = decodeURIComponent(path.split(/[?#]/)[0]).replace(/\/+$/, "").split("/").pop()?.toLowerCase().replace(/\.html?$/, "") ?? "";
    if (!want) return [];
    return all
        .map(d => {
            const slug = d.path.split("/").pop() ?? "";
            const score = slug.includes(want) || want.includes(slug) ? 0 : distance(want, slug) / Math.max(want.length, slug.length);
            return { d, score };
        })
        .filter(x => x.score <= 0.45)
        .sort((a, b) => a.score - b.score)
        .slice(0, 3)
        .map(x => x.d);
}

// The static 404.html is served for any missing URL, so the path is only known in the browser.
const subscribe = () => () => {};
const browserPath = () => window.location.pathname;
const serverPath = () => "";

/** `$ pphat open <path>` → ENOENT, then "did you mean" from the catalog. */
export function NotFoundTerminal({ destinations }: { destinations: Destination[] }) {
    const routed = usePathname();
    const path = useSyncExternalStore(subscribe, browserPath, serverPath) || (routed !== "/_not-found" ? routed : "") || "";
    const shown = path || "…";
    const hits = path ? suggest(path, destinations) : [];
    return (
        <Terminal title="tty · skills.pphat.me">
            <p>
                <span className="text-code-muted select-none">$ </span>pphat open <span className="text-sky-300 break-all">{shown}</span>
            </p>
            <p>
                <span className="text-red-400">✗ ENOENT</span> <span className="text-code-muted">no page or skill at that path</span>
            </p>
            {hits.length > 0 ? (
                <>
                    <p className="pt-2 text-code-muted">→ did you mean</p>
                    <ul className="space-y-1">
                        {hits.map(h => (
                            <li key={h.path} className="flex gap-3 min-w-0">
                                <Link href={h.path} className="shrink-0 text-emerald-400 hover:underline underline-offset-4">
                                    {h.path}
                                </Link>
                                <span className="truncate text-code-muted">{h.label}</span>
                            </li>
                        ))}
                    </ul>
                </>
            ) : (
                path && (
                    <p className="pt-2 text-code-muted">
                        → no close match. Browse the{" "}
                        <Link href="/#catalog" className="text-emerald-400 hover:underline underline-offset-4">
                            catalog
                        </Link>{" "}
                        or{" "}
                        <Link href="/submit" className="text-emerald-400 hover:underline underline-offset-4">
                            submit one
                        </Link>
                        .
                    </p>
                )
            )}
            <p className="pt-2">
                <span className="text-code-muted select-none">$ </span>
                <span aria-hidden className="inline-block w-2 h-[1.1em] align-text-bottom bg-code-foreground motion-safe:animate-pulse" />
            </p>
        </Terminal>
    );
}
