"use client";

import React, { useMemo, useState } from "react";
import { Brackets } from "../Brackets";
import { CopyButton } from "../CopyCommand";
import { CLI, PKGS, SETUP_CMD, type Pkg } from "@/lib/install";
import { SideRulers } from "../home/SideRulers";
import Link from "next/link";
import { SKILL_CATEGORIES, skillPath, type Skill, type SkillCategory } from "@/lib/skills";
import { SkillCounts } from "./SkillCounts";
import { VerifiedBadge } from "../icons/verified";
import { authorPath, avatarUrl } from "@/lib/authors";

/** Skill name → its author's login and whether the credit is verified. */
export type Owners = Record<string, { login: string; verified: boolean }>;

type Filter = "all" | SkillCategory;
const REPO = "pphatdev/skills";

const pad = (n: number, w = 3) => String(n).padStart(w, "0");

/**
 * Builds the `pphat add skill` command for the current selection: no selection keeps the
 * interactive picker, a selection pins `--skill`, and chosen agents add `-a`.
 */
export function buildCommand(pkg: Pkg, picked: string[], agents: string[]) {
    const parts = [`${CLI[pkg]} add skill ${REPO}`];
    if (picked.length) parts.push(`--skill ${picked.join(" ")}`);
    if (agents.length) parts.push(`-a ${agents.join(" ")}`);
    if (picked.length && agents.length) parts.push("-y");
    return parts.join(" ");
}

const Check = ({ on }: { on: boolean }) => (
    <span aria-hidden className={`flex items-center justify-center w-4 h-4 border transition-colors ${on ? "bg-foreground border-foreground text-background" : "border-muted-foreground/50 text-transparent group-hover:border-foreground"}`}>
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="square">
            <path d="M4 12l5 5L20 6" />
        </svg>
    </span>
);

/**
 * The skills catalog: a `$ find` toolbar with category tabs, a hairline grid of skill cards
 * (tick to select), and a sticky dark command builder that turns the selection and the
 * chosen target agents into one copyable install command.
 */
export default function SkillCatalog({ skills, agents, owners, skillsSh = {} }: { skills: Skill[]; agents: { id: string; name: string }[]; owners: Owners; skillsSh?: Record<string, number> }) {
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState<Filter>("all");
    /** Lower-cased login of the author to show, or null for everyone. */
    const [author, setAuthor] = useState<string | null>(null);
    const [picked, setPicked] = useState<string[]>([]);
    const [targets, setTargets] = useState<string[]>([]);
    const [pkg, setPkg] = useState<Pkg>("npm");

    // Everyone credited with a skill, most skills first: the author chips.
    const authors = useMemo(() => {
        const counts = new Map<string, { login: string; count: number }>();
        for (const s of skills) {
            const login = owners[s.id]?.login;
            if (!login) continue;
            const a = counts.get(login.toLowerCase()) ?? { login, count: 0 };
            a.count++;
            counts.set(login.toLowerCase(), a);
        }
        return [...counts.values()].sort((a, b) => b.count - a.count || a.login.localeCompare(b.login));
    }, [skills, owners]);

    // Category counts follow the chosen author.
    const tabs = useMemo(() => {
        const mine = skills.filter(s => !author || owners[s.id]?.login.toLowerCase() === author);
        return [
            { id: "all" as Filter, count: mine.length },
            ...SKILL_CATEGORIES.map(c => ({ id: c as Filter, count: mine.filter(s => s.category === c).length })).filter(t => t.count > 0 || t.id === filter),
        ];
    }, [skills, owners, author, filter]);

    const shown = useMemo(() => {
        const q = query.trim().toLowerCase();
        return skills.filter(
            s =>
                (filter === "all" || s.category === filter) &&
                (!author || owners[s.id]?.login.toLowerCase() === author) &&
                (!q || s.name.includes(q) || s.description.toLowerCase().includes(q) || (s.role ?? "").toLowerCase().includes(q) || (owners[s.id]?.login.toLowerCase() ?? "").includes(q.replace(/^@/, "")))
        );
    }, [skills, query, filter, author, owners]);

    const toggle = (list: string[], set: (v: string[]) => void, id: string) => set(list.includes(id) ? list.filter(x => x !== id) : [...list, id]);
    // Keep the command in catalog order, not click order, so it reads predictably.
    const pickedOrdered = skills.map(s => s.id).filter(n => picked.includes(n));
    const command = buildCommand(pkg, pickedOrdered, agents.map(a => a.id).filter(id => targets.includes(id)));
    const invocable = skills.filter(s => s.invocable).length;

    return (
        <section id="catalog" className="relative scroll-mt-20 py-16 sm:py-20 border-b border-border/60">
            <SideRulers edges="top" />
            <SideRulers edges="right" scroll />
            <div className="container mx-auto max-w-6xl px-4 sm:px-6">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-10">
                    <div className="flex flex-col gap-3 max-w-xl">
                        <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-muted-foreground">
                            <span className="text-primary">{"//"}</span> catalog
                        </span>
                        <h2 className="text-4xl sm:text-5xl font-display font-normal uppercase leading-[1.05] text-foreground">Browse the skills</h2>
                        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                            Tick the skills you want and pick your agents. The command below builds itself, ready to paste.
                        </p>
                        <Link href="/submit" className="self-start inline-flex items-center gap-2 font-mono text-xs text-muted-foreground hover:text-foreground transition-colors">
                            <span className="text-primary">+</span> submit a skill →
                        </Link>
                    </div>
                    <dl className="relative grid grid-cols-3 border border-border bg-card/40 font-mono shrink-0">
                        <Brackets size={8} inset={-1} />
                        {[
                            ["total", skills.length],
                            ["invocable", invocable],
                            ["selected", picked.length],
                        ].map(([k, v], i) => (
                            <div key={k} className={`flex flex-col gap-1 px-5 py-3 ${i ? "border-l border-border" : ""}`}>
                                <dt className="text-[9px] uppercase tracking-widest text-muted-foreground">{k}</dt>
                                <dd className="text-2xl font-display tabular-nums text-foreground">{v}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
            </div>

            <div className="px-4 sm:px-6 dock:px-24">
                <div className="relative border border-border bg-card/40">
                    <Brackets size={12} inset={-1} />

                    {/* toolbar: find + categories */}
                    <div className="sticky top-20 dock:top-0 z-20 border-b border-border bg-background/90 backdrop-blur-xl font-mono">
                        <label className="flex items-center gap-3 h-12 px-4 text-sm border-b border-border">
                            <span className="text-muted-foreground select-none">$ find</span>
                            <input
                                type="text"
                                placeholder="skill, role or keyword…"
                                value={query}
                                onChange={e => setQuery(e.target.value)}
                                aria-label="Search skills"
                                className="flex-1 min-w-0 bg-transparent outline-none text-foreground placeholder:text-muted-foreground/50"
                            />
                            {query && (
                                <button onClick={() => setQuery("")} className="text-[10px] uppercase tracking-widest text-muted-foreground hover:text-foreground cursor-pointer">
                                    clear
                                </button>
                            )}
                            <span className="text-[10px] uppercase tracking-widest text-muted-foreground tabular-nums whitespace-nowrap">
                                {shown.length} match{shown.length === 1 ? "" : "es"}
                            </span>
                        </label>
                        <div className="flex overflow-x-auto [scrollbar-width:none]">
                            {tabs.map(t => (
                                <button
                                    key={t.id}
                                    onClick={() => setFilter(t.id)}
                                    aria-pressed={filter === t.id}
                                    className={`shrink-0 flex items-center gap-2 h-10 px-4 border-r border-border text-[11px] uppercase tracking-widest transition-colors cursor-pointer ${
                                        filter === t.id ? "bg-foreground text-background font-bold" : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
                                    }`}
                                >
                                    {t.id}
                                    <span className="tabular-nums text-[10px] opacity-60">{t.count}</span>
                                </button>
                            ))}
                            {/* author chips, at the far end of the row: one author's skills only (click again for everyone) */}
                            {authors.length > 1 && (
                                <div role="group" aria-label="Filter by author" className="ml-auto flex border-l border-border">
                                    {authors.map(a => {
                                        const on = author === a.login.toLowerCase();
                                        return (
                                            <button
                                                key={a.login}
                                                type="button"
                                                onClick={() => setAuthor(on ? null : a.login.toLowerCase())}
                                                aria-pressed={on}
                                                title={on ? "Show every author" : `Only skills by @${a.login}`}
                                                className={`group/author shrink-0 flex items-center gap-2 h-10 px-4 border-r last:border-r-0 border-border text-[11px] tracking-widest transition-colors cursor-pointer ${
                                                    on ? "bg-foreground text-background font-bold" : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
                                                }`}
                                            >
                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                <img src={avatarUrl(a.login, 40)} alt="" width={16} height={16} loading="lazy" className={`w-4 h-4 shrink-0 border border-border transition-[filter] ${on ? "" : "grayscale group-hover/author:grayscale-0"}`} />
                                                @{a.login}
                                                <span className="tabular-nums text-[10px] opacity-60">{a.count}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* grid */}
                    {shown.length ? (
                        <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 min-[112rem]:grid-cols-4 gap-px bg-border">
                            {shown.map(s => {
                                const on = picked.includes(s.id);
                                const n = skills.indexOf(s) + 1;
                                return (
                                    <li key={s.id} className={`group relative flex flex-col bg-background transition-colors ${on ? "bg-muted/50" : "hover:bg-muted/25"}`}>
                                        {on && <span aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-foreground" />}
                                        <button
                                            type="button"
                                            role="checkbox"
                                            aria-checked={on}
                                            onClick={() => toggle(picked, setPicked, s.id)}
                                            className="flex flex-col gap-3 flex-1 p-5 text-left cursor-pointer"
                                        >
                                            <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                                                <span className="tabular-nums text-muted-foreground/60">{pad(n)}</span>
                                                <span className="px-1.5 border border-border">{s.category}</span>
                                                {s.invocable && <span className="px-1.5 border border-border normal-case tracking-normal">/{s.name}</span>}
                                                <span className="ml-auto">
                                                    <Check on={on} />
                                                </span>
                                            </span>
                                            <span className="flex flex-col gap-1">
                                                <span className="font-mono text-base font-bold text-foreground">{s.name}</span>
                                                {s.role && <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground/70">{s.role}</span>}
                                            </span>
                                            <span className="text-[13px] leading-relaxed text-muted-foreground line-clamp-3">{s.description}</span>
                                        </button>
                                        <div className="flex items-center gap-3 px-5 h-10 border-t border-dashed border-border font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                                            {owners[s.id] && (
                                                <Link
                                                    href={authorPath(owners[s.id].login)}
                                                    className="group/owner flex items-center gap-2 min-w-0 normal-case tracking-normal text-[11px] hover:text-foreground transition-colors"
                                                    aria-label={`Skills by @${owners[s.id].login}`}
                                                    title={owners[s.id].verified ? "Verified author" : "Unverified: credited to the source repo's owner"}
                                                >
                                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                                    <img src={avatarUrl(owners[s.id].login, 40)} alt="" width={16} height={16} loading="lazy" className="w-4 h-4 shrink-0 border border-border grayscale group-hover/owner:grayscale-0 transition-[filter]" />
                                                    <span className="truncate">@{owners[s.id].login}</span>
                                                    {owners[s.id].verified && <VerifiedBadge verified label="verified" className="w-3.5 h-3.5" />}
                                                </Link>
                                            )}
                                            <span aria-hidden className="text-muted-foreground/40">·</span>
                                            <SkillCounts id={s.id} skillsSh={skillsSh[s.id]} downloads={false} className="shrink-0" />
                                            <Link href={skillPath(s.id)} className="ml-auto hover:text-foreground transition-colors" aria-label={`${s.name} skill details`}>
                                                details →
                                            </Link>
                                            <a href={s.url} target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors" aria-label={`${s.name} source on GitHub`}>
                                                source ↗
                                            </a>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    ) : (
                        <div className="flex flex-col items-center gap-2 py-20 font-mono text-center">
                            <span className="text-[10px] uppercase tracking-widest text-muted-foreground">0 matches</span>
                            <span className="text-sm text-muted-foreground">
                                {skills.length ? "No skill matches that search." : "The skill registry could not be reached at build time."}
                            </span>
                        </div>
                    )}

                    {/* command builder */}
                    <div className="dark sticky bottom-0 z-20 border-t border-code-border bg-code text-code-foreground font-mono">
                        <div className="flex flex-wrap items-stretch border-b border-code-border text-[10px] uppercase tracking-widest text-code-muted">
                            <span className="flex items-center px-4 h-9 border-r border-code-border text-code-foreground font-bold">builder</span>
                            <span className="flex items-center px-4 h-9 border-r border-code-border tabular-nums">
                                {picked.length ? `${picked.length} selected` : "interactive"}
                            </span>
                            <div className="flex items-stretch overflow-x-auto [scrollbar-width:none] min-w-0 flex-1" role="group" aria-label="Target agents">
                                <span className="flex items-center px-3 h-9 shrink-0">-a</span>
                                {agents.map(a => {
                                    const on = targets.includes(a.id);
                                    return (
                                        <button
                                            key={a.id}
                                            onClick={() => toggle(targets, setTargets, a.id)}
                                            aria-pressed={on}
                                            title={a.name}
                                            className={`shrink-0 px-3 h-9 border-l border-code-border normal-case tracking-normal text-[11px] cursor-pointer transition-colors ${on ? "bg-code-foreground text-code font-bold" : "hover:text-code-foreground"}`}
                                        >
                                            {a.id}
                                        </button>
                                    );
                                })}
                                {!targets.length && <span className="flex items-center px-3 h-9 border-l border-code-border normal-case tracking-normal shrink-0">auto-detect</span>}
                            </div>
                            <div className="flex">
                                {PKGS.map(p => (
                                    <button
                                        key={p}
                                        onClick={() => setPkg(p)}
                                        aria-pressed={pkg === p}
                                        className={`px-3 h-9 border-l border-code-border normal-case tracking-normal text-[11px] cursor-pointer transition-colors ${pkg === p ? "bg-code-foreground text-code font-bold" : "hover:text-code-foreground"}`}
                                    >
                                        {p}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="flex items-center gap-3 min-h-10 py-1.5 pl-4 pr-1.5 text-xs sm:text-sm border-b border-dashed border-code-border text-code-muted">
                            <span className="select-none">$</span>
                            <code className="flex-1 min-w-0 break-all select-all">{SETUP_CMD[pkg]}</code>
                            <span className="hidden sm:inline text-[10px] uppercase tracking-widest select-none">once</span>
                            <CopyButton text={SETUP_CMD[pkg]} label={`Copy: ${SETUP_CMD[pkg]}`} className="w-9! h-9!" />
                        </div>
                        <div className="flex items-center gap-3 min-h-12 py-2 pl-4 pr-1.5 text-xs sm:text-sm">
                            <span className="text-code-muted select-none">$</span>
                            <code className="flex-1 min-w-0 break-all select-all" aria-live="polite">
                                {command}
                            </code>
                            {(picked.length > 0 || targets.length > 0) && (
                                <button
                                    onClick={() => {
                                        setPicked([]);
                                        setTargets([]);
                                    }}
                                    className="text-[10px] uppercase tracking-widest text-code-muted hover:text-code-foreground cursor-pointer"
                                >
                                    reset
                                </button>
                            )}
                            <CopyButton text={command} label={`Copy: ${command}`} className="w-9! h-9!" />
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
