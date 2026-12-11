"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Brackets } from "../Brackets";
import InstallGraph, { STEPS, type AgentMark } from "./InstallGraph";
import { CopyButton } from "../CopyCommand";
import { CLI, PKGS, SETUP_CMD, type Pkg } from "@/lib/install";
import { TechField } from "../home/TechField";
import type { Skill } from "@/lib/skills";
import { REGISTRY_URL } from "@/lib/site";
import registryPkg from "@pphatdev/registry/package.json";

const REPO = "pphatdev/skills";
type Specimen = Pick<Skill, "name" | "id" | "folder" | "description" | "invocable" | "files" | "category">;

/**
 * Skills page hero as a technical drawing: a blueprint backdrop and drawing title strip,
 * a spec sheet (h1, readouts, install command), and Fig. 1, a live node graph of the
 * install (`InstallGraph`): detect → fetch → write → lock for each sample skill in turn.
 */
export default function SkillsHero({ total, categories, files, agents, specimens, agentMarks = [], strip }: { strip?: React.ReactNode; total: number; categories: number; files: number; agents: number; specimens: Specimen[]; agentMarks?: AgentMark[] }) {
    const [pkg, setPkg] = useState<Pkg>("npm");
    const [tick, setTick] = useState(0);
    const [paused, setPaused] = useState(false);
    const [still, setStill] = useState(false);

    useEffect(() => {
        const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
        const sync = () => setStill(mq.matches);
        sync();
        mq.addEventListener("change", sync);
        return () => mq.removeEventListener("change", sync);
    }, []);

    const focus = specimens.length ? Math.floor(tick / STEPS.length) % specimens.length : 0;
    // Reduced motion shows the finished run, so the whole session reads at once.
    const step = still ? STEPS.length - 1 : tick % STEPS.length;
    const pick = (i: number) => setTick(i * STEPS.length);

    useEffect(() => {
        if (paused || still || !specimens.length) return;
        const t = setTimeout(() => setTick(n => n + 1), STEPS[step].ms);
        return () => clearTimeout(t);
    }, [paused, still, specimens.length, tick, step]);

    const setupCmd = SETUP_CMD[pkg];
    const installCmd = `${CLI[pkg]} add skill ${REPO}`;

    return (
        <section id="hero" className="isolate relative flex flex-col md:min-h-[calc(100svh-6rem)] dock:min-h-svh border-b border-border/60 overflow-hidden">
            {/* blueprint backdrop: grid, cursor crosshair readout and edge rulers */}
            <div aria-hidden className="absolute inset-0 -z-10">
                <TechField className="mask-[linear-gradient(to_bottom,black_65%,transparent)]" />
            </div>

            {/* drawing title strip */}
            <div className="relative z-10 border-b border-dashed border-border bg-background/70 backdrop-blur-sm font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                <div className="container mx-auto max-w-6xl px-4 sm:px-6 flex items-stretch h-9 overflow-x-auto [scrollbar-width:none]">
                    {[
                        ["dwg", "skl-001"],
                        ["title", "skill registry"],
                        ["rev", `v${registryPkg.version}`],
                        ["sheet", "01 / 01"],
                        ["scale", "1 : 1"],
                    ].map(([k, v], i) => (
                        <span key={k} className={`flex items-center gap-2 shrink-0 px-3 ${i ? "border-l border-dashed border-border" : "pl-0"}`}>
                            <span className="text-muted-foreground/60">{k}</span>
                            <span className="text-foreground">{v}</span>
                        </span>
                    ))}
                    <span className="ml-auto flex items-center gap-2 shrink-0 pl-3">
                        <span className={`w-1.5 h-1.5 bg-primary ${still || paused ? "" : "animate-pulse"}`} />
                        {paused ? "hold" : "live"}
                    </span>
                </div>
            </div>

            <div className="flex-1 flex flex-col justify-center pt-10 sm:pt-14 dock:pt-12 pb-12 sm:pb-16">
                <div className="container mx-auto max-w-6xl px-4 sm:px-6">
                    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] gap-10 lg:gap-12 items-center">
                        {/* ---------- spec sheet ---------- */}
                        <div className="flex flex-col gap-6">
                            <div className="flex flex-col gap-3">
                                <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-muted-foreground">
                                    <span className="text-primary">{"//"}</span> skill registry <span className="text-muted-foreground/50">· spec</span>
                                </span>
                                <h1 className="text-4xl sm:text-5xl md:text-6xl font-display font-normal uppercase leading-[1.05] text-foreground">Skills for your coding agent</h1>
                                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-xl">
                                    Drop-in <code className="font-mono text-[0.9em] px-1 border border-border bg-muted/50">SKILL.md</code> playbooks for planning, debugging, testing, docs and security. Pick the ones you want and install them into Claude Code, Cursor, Copilot and {agents - 3} other agents with one command.
                                </p>
                            </div>

                            {/* readouts as a drawing title block */}
                            <dl className="relative grid grid-cols-2 border border-border bg-background/70 backdrop-blur-sm font-mono">
                                <Brackets size={8} inset={-1} />
                                {[
                                    ["skills", total, "in .agents/skills"],
                                    ["agents", agents, "install targets"],
                                    ["categories", categories, "design → rules"],
                                    ["files", files, "md · scripts · templates"],
                                ].map(([k, v, note], i) => (
                                    <div key={k} className={`flex flex-col gap-0.5 px-4 py-3 ${i % 2 ? "border-l border-border" : ""} ${i >= 2 ? "border-t border-border" : ""}`}>
                                        <dt className="flex items-center justify-between text-[9px] uppercase tracking-widest text-muted-foreground">
                                            {k}
                                            <span className="tabular-nums text-muted-foreground/50">{String.fromCharCode(65 + i)}</span>
                                        </dt>
                                        <dd className="text-3xl font-display tabular-nums text-foreground">{v || "--"}</dd>
                                        <dd className="text-[10px] text-muted-foreground/70 truncate">{note}</dd>
                                    </div>
                                ))}
                            </dl>

                            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-xs text-muted-foreground">
                                <Link href="#catalog" className="group inline-flex items-center gap-2 hover:text-foreground transition-colors">
                                    <span className="w-6 h-px bg-current" />
                                    browse the catalog
                                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="transition-transform group-hover:translate-y-0.5" aria-hidden>
                                        <path d="M12 5v14" />
                                        <path d="m19 12-7 7-7-7" />
                                    </svg>
                                </Link>
                                <a href={`${REGISTRY_URL}/docs/skills/how-it-works`} className="hover:text-foreground transition-colors">
                                    how skills work →
                                </a>
                            </div>
                        </div>

                        {/* ---------- right column: install command over fig. 1 ---------- */}
                        <div className="flex flex-col gap-4 min-w-0">
                            {/* command */}
                            <div className="dark border border-code-border bg-code text-code-foreground font-mono">
                                <div className="flex items-stretch h-8 border-b border-code-border text-[10px] uppercase tracking-widest text-code-muted">
                                    <span className="flex items-center px-3">install</span>
                                    <div className="ml-auto flex">
                                        {PKGS.map(p => (
                                            <button
                                                key={p}
                                                onClick={() => setPkg(p)}
                                                aria-pressed={pkg === p}
                                                className={`px-3 border-l border-code-border normal-case tracking-normal text-[11px] cursor-pointer transition-colors ${pkg === p ? "bg-code-foreground text-code font-bold" : "hover:text-code-foreground"}`}
                                            >
                                                {p}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <div className="flex items-center gap-3 h-11 pl-4 pr-1.5 text-xs sm:text-sm border-b border-dashed border-code-border text-code-muted">
                                    <span className="select-none">$</span>
                                    <code className="flex-1 truncate select-all" title={setupCmd}>
                                        {setupCmd}
                                    </code>
                                    <span className="hidden sm:inline text-[10px] uppercase tracking-widest select-none">once</span>
                                    <CopyButton text={setupCmd} label={`Copy: ${setupCmd}`} className="w-9! h-9!" />
                                </div>
                                <div className="flex items-center gap-3 h-12 pl-4 pr-1.5 text-xs sm:text-sm">
                                    <span className="text-code-muted select-none">$</span>
                                    <code className="flex-1 truncate select-all">{installCmd}</code>
                                    <CopyButton text={installCmd} label={`Copy: ${installCmd}`} className="w-9! h-9!" />
                                </div>
                            </div>
                            {/* ---------- fig. 1: the install as a live graph ---------- */}
                            <InstallGraph
                                command={CLI[pkg]}
                                repo={REPO}
                                total={total}
                                agents={agents}
                                specimens={specimens}
                                agentMarks={agentMarks}
                                focus={focus}
                                step={step}
                                onPick={pick}
                                onHover={setPaused}
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* one scrolling line of every skill along the bottom edge */}
            {strip && <div className="relative z-10 -mb-px bg-background/70 backdrop-blur-sm">{strip}</div>}
        </section>
    );
}
