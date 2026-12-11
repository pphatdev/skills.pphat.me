"use client";

import { useEffect, useState } from "react";

/** Totals per skill id from /api/stats (installs through `pphat`, downloads from this site). */
type Counts = Record<string, { install?: number; download?: number }>;

let statsPromise: Promise<Counts> | null = null;

/** One /api/stats request per page, shared by every counter on it. {} where it doesn't run (next dev). */
function loadStats(): Promise<Counts> {
    statsPromise ??= fetch("/api/stats")
        .then(r => (r.ok && r.headers.get("Content-Type")?.includes("application/json") ? r.json() : {}))
        .then((d: { counts?: Counts }) => d.counts ?? {})
        .catch(() => ({}));
    return statsPromise;
}

const fmt = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const plural = (n: number, one: string) => `${fmt.format(n)} ${one}${n === 1 ? "" : "s"}`;

/**
 * A skill's installs and downloads. `skillsSh` is the install count skills.sh reported at
 * build time; this site's own count (installs through `pphat`, downloads here) is added once
 * /api/stats answers, so the server render already shows a number.
 */
export function SkillCounts({ id, skillsSh = 0, downloads = true, className = "" }: { id: string; skillsSh?: number; downloads?: boolean; className?: string }) {
    const [own, setOwn] = useState<{ install: number; download: number } | null>(null);
    useEffect(() => {
        let live = true;
        loadStats().then(c => live && setOwn({ install: c[id]?.install ?? 0, download: c[id]?.download ?? 0 }));
        return () => {
            live = false;
        };
    }, [id]);
    const installs = skillsSh + (own?.install ?? 0);
    const title = `${own ? `${own.install} with pphat, ` : ""}${skillsSh} with skills.sh${own && downloads ? ` · ${own.download} downloaded here` : ""}`;
    return (
        <span className={`tabular-nums ${className}`} title={title}>
            {plural(installs, "install")}
            {downloads && own && own.download > 0 && <> · {plural(own.download, "download")}</>}
        </span>
    );
}
