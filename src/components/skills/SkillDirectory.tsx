"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { CopyButton } from "@/components/CopyCommand";
import { CLI } from "@/lib/install";

export type DirectoryEntry = {
    id: string;
    source: string;
    skillId: string;
    name: string;
    installs: number;
    /** Our own page, when the skill is in this catalog. */
    local?: string;
};

const PAGE = 50;
const fmt = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const full = new Intl.NumberFormat("en");
const pad = (n: number) => String(n).padStart(4, "0");
const COLS = "grid grid-cols-[3rem_minmax(0,1fr)_auto] md:grid-cols-[3rem_minmax(0,1fr)_minmax(0,18rem)_5rem] items-center gap-x-4";

/** The install command for one entry: names are checked against GitHub's charset at build time. */
/** GitHub avatar (served by GitHub; inlined so this client file doesn't pull in lib/authors). */
const avatar = (owner: string) => `https://avatars.githubusercontent.com/${owner}?size=64`;

const command = (e: DirectoryEntry) => `${CLI.npm} add skill ${e.source} --skill ${e.skillId}`;

/** Ranked, filterable index of the skills.sh directory, shown 50 rows at a time. */
export default function SkillDirectory({ entries }: { entries: DirectoryEntry[] }) {
    const [query, setQuery] = useState("");
    const [shown, setShown] = useState(PAGE);
    const q = useDeferredValue(query.trim().toLowerCase());

    // rank stays the position in the full list, so a filtered row keeps its number
    const ranked = useMemo(() => entries.map((e, i) => ({ ...e, rank: i + 1 })), [entries]);
    const matches = useMemo(
        () => (q ? ranked.filter(e => e.id.toLowerCase().includes(q) || e.name.toLowerCase().includes(q)) : ranked),
        [ranked, q]
    );
    const top = entries[0]?.installs ?? 0;
    const rows = matches.slice(0, shown);

    return (
        <div className="flex flex-col gap-3">
            <label className="flex items-center gap-3 h-11 px-4 border border-border bg-background/70 font-mono text-sm focus-within:border-foreground/40 transition-colors">
                <span className="text-primary select-none">{"/"}</span>
                <input
                    type="search"
                    value={query}
                    onChange={e => {
                        setQuery(e.target.value);
                        setShown(PAGE);
                    }}
                    placeholder="filter by skill, owner or repo"
                    aria-label="Filter the directory"
                    className="flex-1 min-w-0 bg-transparent outline-none placeholder:text-muted-foreground/60"
                />
                <span className="text-[10px] uppercase tracking-widest tabular-nums text-muted-foreground">
                    {matches.length} / {entries.length}
                </span>
            </label>

            <div className="border border-border">
                <div className={`${COLS} h-9 px-4 border-b border-border bg-muted/30 font-mono text-[9px] uppercase tracking-widest text-muted-foreground/70`}>
                    <span>rank</span>
                    <span>skill · source</span>
                    <span className="hidden md:block">install</span>
                    <span className="text-right">installs</span>
                </div>
                {rows.length ? (
                    <ol>
                        {rows.map(e => {
                            const [owner, repo] = e.source.split("/");
                            return (
                                <li key={e.id} className={`group relative ${COLS} px-4 py-3 border-b border-border last:border-b-0 hover:bg-muted/25 transition-colors`}>
                                    <span aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-primary scale-y-0 group-hover:scale-y-100 origin-top transition-transform" />
                                    <span className="font-mono text-[11px] tabular-nums text-muted-foreground/60 group-hover:text-primary transition-colors">{pad(e.rank)}</span>
                                    <span className="flex items-center gap-3 min-w-0">
                                        <a href={`https://github.com/${owner}`} target="_blank" rel="noopener noreferrer nofollow" title={`@${owner} on GitHub`} className="shrink-0">
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img src={avatar(owner)} alt={`@${owner}`} width={32} height={32} loading="lazy" decoding="async" className="w-8 h-8 border border-border bg-muted object-cover grayscale group-hover:grayscale-0 transition-[filter]" />
                                        </a>
                                        <span className="flex flex-col gap-1 min-w-0">
                                            <span className="flex items-center gap-2 min-w-0">
                                                {e.local ? (
                                                    <Link href={e.local} className="font-mono text-sm font-bold text-foreground truncate hover:text-primary transition-colors">
                                                        {e.name}
                                                    </Link>
                                                ) : (
                                                    <a href={`https://skills.sh/${e.source}/${e.skillId}`} target="_blank" rel="noopener noreferrer nofollow" className="font-mono text-sm font-bold text-foreground truncate hover:text-primary transition-colors">
                                                        {e.name}
                                                    </a>
                                                )}
                                                {e.local && <span className="shrink-0 px-1.5 py-0.5 border border-primary/40 font-mono text-[9px] uppercase tracking-widest text-primary">in catalog</span>}
                                            </span>
                                            <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground/70 truncate">
                                                <a href={`https://github.com/${owner}`} target="_blank" rel="noopener noreferrer nofollow" className="hover:text-foreground transition-colors">
                                                    {owner}
                                                </a>
                                                /
                                                <a href={`https://github.com/${e.source}`} target="_blank" rel="noopener noreferrer nofollow" className="hover:text-foreground transition-colors">
                                                    {repo}
                                                </a>
                                            </span>
                                        </span>
                                    </span>
                                    <span className="dark hidden md:flex items-center gap-2 h-8 pl-3 pr-0 border border-code-border bg-code text-code-foreground font-mono text-[10px] min-w-0">
                                        <span className="text-code-muted select-none">$</span>
                                        <code className="flex-1 min-w-0 truncate select-all" title={command(e)}>
                                            {command(e)}
                                        </code>
                                        <CopyButton text={command(e)} label={`Copy: ${command(e)}`} className="border-0 border-l" />
                                    </span>
                                    <span className="flex flex-col items-end gap-1" title={`${full.format(e.installs)} installs on skills.sh`}>
                                        <span className="text-xl font-display tabular-nums text-foreground">{fmt.format(e.installs)}</span>
                                        {/* share of the top entry, on a log scale so the long tail still shows */}
                                        <span aria-hidden className="relative w-16 h-1 bg-muted">
                                            <span className="absolute inset-y-0 left-0 bg-primary/70" style={{ width: `${top ? ((Math.log10(e.installs + 1) / Math.log10(top + 1)) * 100).toFixed(1) : 0}%` }} />
                                        </span>
                                        <CopyButton text={command(e)} label={`Copy: ${command(e)}`} className="md:hidden" />
                                    </span>
                                </li>
                            );
                        })}
                    </ol>
                ) : (
                    <p className="py-16 text-center font-mono text-sm text-muted-foreground">No skills match “{query}”.</p>
                )}
                <div className="flex items-center justify-between gap-4 px-4 h-10 border-t border-dashed border-border font-mono text-[9px] uppercase tracking-widest text-muted-foreground/60">
                    <span>ranked by installs on skills.sh</span>
                    {shown < matches.length ? (
                        <button type="button" onClick={() => setShown(n => n + PAGE)} className="text-[10px] font-bold text-foreground hover:text-primary transition-colors cursor-pointer">
                            show {Math.min(PAGE, matches.length - shown)} more →
                        </button>
                    ) : (
                        <span className="tabular-nums">{rows.length} shown</span>
                    )}
                </div>
            </div>
        </div>
    );
}
