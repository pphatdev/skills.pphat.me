"use client";

import React, { useEffect, useId, useState, type CSSProperties } from "react";
import Link from "next/link";
import { Brackets } from "../Brackets";
import { CopyButton } from "../CopyCommand";
import { TechField } from "../home/TechField";
import type { Skill } from "@/lib/skills";
import { REGISTRY_URL } from "@/lib/site";
import registryPkg from "@pphatdev/registry/package.json";

type Pkg = "npm" | "pnpm" | "bun";
const RUNNER: Record<Pkg, string> = { npm: "npx", pnpm: "pnpm dlx", bun: "bunx" };
const REPO = "pphatdev/skills";
/** One install stage per tick; a skill takes four ticks (detect → fetch → write → lock). */
const TICK_MS = 900;
const STAGES = ["detect", "fetch", "write", "lock"] as const;
/** Skill colour from the home hero's Registry Flow: every payload type rides the same sky accent. */
const SKY = "#38bdf8";
/** Agents drawn on the schematic; the rest are summed into a "+N" box. */
const DRAWN_AGENTS = [
    ["claude", ".claude/skills/"],
    ["cursor", ".cursor/skills/"],
    ["copilot", ".github/skills/"],
] as const;

type Specimen = Pick<Skill, "name" | "description" | "invocable" | "files" | "category">;
/** An agent's real logo (data URI) with its ink on the light / dark page background. */
export type AgentMark = { id: string; name: string; mark: string; light: string; dark: string };

/**
 * An agent logo inside the schematic: the mark is an alpha mask over a rect filled with the
 * theme's ink (brand colour where it reads, else near-black / near-white), so it recolours
 * with the theme like the targets table.
 */
function Mark({ uid, agent, x, y, size }: { uid: string; agent: AgentMark; x: number; y: number; size: number }) {
    const id = `${uid}-mark-${agent.id}-${size}`;
    return (
        <g style={{ "--ink-l": agent.light, "--ink-d": agent.dark } as CSSProperties} aria-label={agent.name} role="img">
            <mask id={id} maskUnits="userSpaceOnUse" x={x} y={y} width={size} height={size} style={{ maskType: "alpha" }}>
                <image href={agent.mark} x={x} y={y} width={size} height={size} />
            </mask>
            <rect x={x} y={y} width={size} height={size} mask={`url(#${id})`} className="fill-(--ink-l) dark:fill-(--ink-d)" />
        </g>
    );
}

/* ---------- schematic geometry (viewBox 600 × 280) ---------- */
const SRC = { x: 16, y: 28, w: 172, h: 216 };
const CLI = { x: 236, y: 82, w: 128, h: 108 };
const LOCK = { x: 248, y: 218, w: 104, h: 26 };
const AGT = { x: 404, w: 180, h: 40, ys: [28, 80, 132, 184] };
const BUS = 136; // y of the CLI's in/out ports
const ROW0 = 96; // first skill row baseline in the source block
const ROW = 22;
const rowY = (i: number) => ROW0 + i * ROW - 4;
const srcWire = (i: number) => `M${SRC.x + SRC.w} ${rowY(i)} H212 V${BUS} H${CLI.x}`;
const agentWire = (i: number) => `M${CLI.x + CLI.w} ${BUS} H390 V${AGT.ys[i] + AGT.h / 2} H${AGT.x}`;
const lockWire = `M${CLI.x + CLI.w / 2} ${CLI.y + CLI.h} V${LOCK.y}`;

/** Turn a flat list of paths into tree lines: `├── scripts/`, `│   └── run.sh`. */
function treeLines(files: string[]): { text: string; dir: boolean }[] {
    type Node = { [k: string]: Node };
    const root: Node = {};
    for (const f of files) f.split("/").reduce<Node>((n, part) => (n[part] ??= {}), root);
    const out: { text: string; dir: boolean }[] = [];
    const walk = (node: Node, pad: string) => {
        // SKILL.md stays first, then folders, then files.
        const keys = Object.keys(node).sort((a, b) =>
            a === "SKILL.md" ? -1 : b === "SKILL.md" ? 1 : Number(!Object.keys(node[a]).length) - Number(!Object.keys(node[b]).length) || a.localeCompare(b)
        );
        keys.forEach((k, i) => {
            const last = i === keys.length - 1;
            const dir = Object.keys(node[k]).length > 0;
            out.push({ text: `${pad}${last ? "└── " : "├── "}${k}${dir ? "/" : ""}`, dir });
            if (dir) walk(node[k], pad + (last ? "    " : "│   "));
        });
    };
    walk(root, "");
    return out;
}

/** A wire that draws itself in sky when lit, with a packet running along it once. */
function Wire({ d, lit, tick }: { d: string; lit: boolean; tick: number }) {
    return (
        <g>
            <path d={d} fill="none" className="stroke-border" strokeWidth="1" strokeDasharray="3 3" />
            {lit && (
                <g key={tick}>
                    <path d={d} pathLength={1} fill="none" stroke={SKY} strokeWidth="1.25" className="flow-draw" />
                    <rect x="-3" y="-3" width="6" height="6" fill={SKY} className="motion-reduce:hidden" style={{ offsetPath: `path('${d}')`, offsetRotate: "0deg", animation: `wire-run ${TICK_MS}ms linear forwards` }} />
                </g>
            )}
        </g>
    );
}

/** Corner ticks on a schematic block, like the HTML brackets. */
const Ticks = ({ x, y, w, h, s = 5, lit = false }: { x: number; y: number; w: number; h: number; s?: number; lit?: boolean }) => (
    <path
        d={`M${x} ${y + s}V${y}H${x + s} M${x + w - s} ${y}H${x + w}V${y + s} M${x + w} ${y + h - s}V${y + h}H${x + w - s} M${x + s} ${y + h}H${x}V${y + h - s}`}
        fill="none"
        strokeWidth="1.5"
        className={lit ? "" : "stroke-muted-foreground/60"}
        stroke={lit ? SKY : undefined}
    />
);

/** Dimension line with end ticks and a centred label. */
const Dim = ({ x1, x2, y, label }: { x1: number; x2: number; y: number; label: string }) => (
    <g className="stroke-muted-foreground/50 fill-muted-foreground" fontSize="8" letterSpacing="1.5">
        <path d={`M${x1} ${y}H${x2} M${x1} ${y - 4}V${y + 4} M${x2} ${y - 4}V${y + 4}`} fill="none" strokeWidth="1" />
        <rect x={(x1 + x2) / 2 - label.length * 3 - 6} y={y - 6} width={label.length * 6 + 12} height="12" className="fill-background stroke-none" />
        <text x={(x1 + x2) / 2} y={y + 3} textAnchor="middle" className="stroke-none uppercase">
            {label}
        </text>
    </g>
);

/**
 * Skills page hero as a technical drawing: a blueprint backdrop and drawing title strip,
 * a spec sheet (h1, readouts, install command), and a live schematic of the install. It
 * shows the source repo feeding `pphat add skill` through detect → fetch → write → lock,
 * wired out to the agent folders and the lockfile, plus a DETAIL A readout of the active skill.
 */
export default function SkillsHero({ total, categories, files, agents, specimens, agentMarks = [] }: { total: number; categories: number; files: number; agents: number; specimens: Specimen[]; agentMarks?: AgentMark[] }) {
    // SVG ids must be unique on the page; useId's punctuation isn't safe inside url(#…).
    const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
    const marks = new Map(agentMarks.map(m => [m.id, m]));
    const drawnIds: string[] = DRAWN_AGENTS.map(d => d[0]);
    const rest = agentMarks.filter(m => !drawnIds.includes(m.id)).slice(0, 6);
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

    useEffect(() => {
        if (paused || still || !specimens.length) return;
        const t = setInterval(() => setTick(n => n + 1), TICK_MS);
        return () => clearInterval(t);
    }, [paused, still, specimens.length]);

    const focus = specimens.length ? Math.floor(tick / STAGES.length) % specimens.length : 0;
    // Reduced motion parks the schematic on "write" so the whole path reads at once.
    const stage = still ? 2 : tick % STAGES.length;
    const pick = (i: number) => setTick(i * STAGES.length);

    const installCmd = `${RUNNER[pkg]} pphat add skill ${REPO}`;
    const current = specimens[focus];
    const focusedCmd = current ? `${installCmd} --skill ${current.name}` : "";
    const more = Math.max(0, total - specimens.length);

    return (
        <section id="hero" className="isolate relative flex flex-col pb-14 sm:pb-20 md:min-h-[calc(100svh-6rem)] dock:-mt-24 dock:min-h-svh dock:pb-16 border-b border-border/60 overflow-hidden">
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

            <div className="flex-1 flex flex-col justify-center pt-10 sm:pt-14 dock:pt-12">
                <div className="container mx-auto max-w-6xl px-4 sm:px-6">
                    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] gap-10 lg:gap-12 items-center">
                        {/* ---------- spec sheet ---------- */}
                        <div className="flex flex-col gap-6">
                            <div className="flex flex-col gap-3">
                                <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-muted-foreground">
                                    <span className="text-primary">{"//"}</span> skill registry <span className="text-muted-foreground/50">· spec</span>
                                </span>
                                <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight leading-[1.08] text-foreground">Skills for your coding agent</h1>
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
                                        <dd className="text-xl font-bold tabular-nums text-foreground">{v || "--"}</dd>
                                        <dd className="text-[10px] text-muted-foreground/70 truncate">{note}</dd>
                                    </div>
                                ))}
                            </dl>

                            {/* command */}
                            <div className="dark border border-code-border bg-code text-code-foreground font-mono">
                                <div className="flex items-stretch h-8 border-b border-code-border text-[10px] uppercase tracking-widest text-code-muted">
                                    <span className="flex items-center px-3">install</span>
                                    <div className="ml-auto flex">
                                        {(Object.keys(RUNNER) as Pkg[]).map(p => (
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
                                <div className="flex items-center gap-3 h-12 pl-4 pr-1.5 text-xs sm:text-sm">
                                    <span className="text-code-muted select-none">$</span>
                                    <code className="flex-1 truncate select-all">{installCmd}</code>
                                    <CopyButton text={installCmd} label={`Copy: ${installCmd}`} className="w-9! h-9!" />
                                </div>
                            </div>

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

                        {/* ---------- schematic ---------- */}
                        <figure className="relative border border-border bg-background/80 backdrop-blur-sm min-w-0" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
                            <Brackets size={12} inset={-1} />
                            <figcaption className="flex items-center gap-2 px-4 h-10 border-b border-dashed border-border font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                                <span className="text-foreground font-bold">fig. 1</span>
                                <span className="text-muted-foreground/50">/</span>
                                <span className="truncate">install schematic</span>
                                <span className="ml-auto flex shrink-0">
                                    {STAGES.map((s, i) => (
                                        <span key={s} className={`px-1.5 border-l border-border first:border-l-0 tabular-nums transition-colors ${i === stage ? "text-foreground font-bold" : "text-muted-foreground/50"}`}>
                                            {String(i + 1).padStart(2, "0")}
                                            <span className="hidden sm:inline"> {s}</span>
                                        </span>
                                    ))}
                                </span>
                            </figcaption>

                            <div className="px-2 sm:px-3 pt-3 font-mono">
                                <svg viewBox="0 0 600 280" className="w-full h-auto select-none" role="img" aria-label={`Schematic: ${REPO} feeds pphat add skill, which writes ${current?.name ?? "skills"} into each agent's skills folder and records it in skills-lock.json.`}>
                                    {/* dimension lines */}
                                    <Dim x1={SRC.x} x2={SRC.x + SRC.w} y={262} label={`${total} skills`} />
                                    <Dim x1={AGT.x} x2={AGT.x + AGT.w} y={12} label={`${agents} targets`} />

                                    {/* wires */}
                                    {specimens.map((_, i) => i !== focus && <path key={i} d={srcWire(i)} fill="none" className="stroke-border/60" strokeWidth="1" strokeDasharray="1 4" />)}
                                    <Wire d={srcWire(focus)} lit={stage === 1} tick={tick} />
                                    {AGT.ys.map((_, i) => (
                                        <Wire key={i} d={agentWire(i)} lit={stage === 2 || (stage === 0 && i < DRAWN_AGENTS.length)} tick={tick} />
                                    ))}
                                    <Wire d={lockWire} lit={stage === 3} tick={tick} />

                                    {/* 01 source */}
                                    <g>
                                        <rect x={SRC.x} y={SRC.y} width={SRC.w} height={SRC.h} className="fill-background stroke-border" />
                                        <Ticks {...SRC} lit={stage === 1} />
                                        <text x={SRC.x + 10} y={SRC.y + 16} fontSize="8" letterSpacing="1.5" className="fill-muted-foreground">
                                            01 · SOURCE
                                        </text>
                                        <text x={SRC.x + 10} y={SRC.y + 36} fontSize="12" fontWeight="700" className="fill-foreground">
                                            {REPO}
                                        </text>
                                        <path d={`M${SRC.x} ${SRC.y + 48}H${SRC.x + SRC.w}`} className="stroke-border" strokeDasharray="3 3" />
                                        {specimens.map((s, i) => {
                                            const on = i === focus;
                                            return (
                                                <g key={s.name} onClick={() => pick(i)} className="cursor-pointer">
                                                    <rect x={SRC.x + 1} y={rowY(i) - 10} width={SRC.w - 2} height={ROW - 2} className={on ? "fill-muted" : "fill-transparent hover:fill-muted/50"} />
                                                    {on && <rect x={SRC.x + 1} y={rowY(i) - 10} width="2" height={ROW - 2} fill={SKY} />}
                                                    <text x={SRC.x + 10} y={rowY(i) + 4} fontSize="8" className="fill-muted-foreground/60">
                                                        {String(i + 1).padStart(2, "0")}
                                                    </text>
                                                    <text x={SRC.x + 26} y={rowY(i) + 4} fontSize="10.5" fontWeight={on ? 700 : 400} className={on ? "" : "fill-muted-foreground"} fill={on ? SKY : undefined}>
                                                        {s.name.length > 20 ? `${s.name.slice(0, 19)}…` : s.name}
                                                    </text>
                                                </g>
                                            );
                                        })}
                                        <text x={SRC.x + 10} y={SRC.y + SRC.h - 10} fontSize="8" letterSpacing="1" className="fill-muted-foreground/70">
                                            {more ? `+${more} MORE · ` : ""}.agents/skills/
                                        </text>
                                    </g>

                                    {/* callout A on the active skill */}
                                    {current && (
                                        <g>
                                            <circle cx={SRC.x + SRC.w - 14} cy={rowY(focus)} r="7" fill="none" stroke={SKY} />
                                            <text x={SRC.x + SRC.w - 14} y={rowY(focus) + 3} textAnchor="middle" fontSize="8" fontWeight="700" fill={SKY}>
                                                A
                                            </text>
                                        </g>
                                    )}

                                    {/* 02 cli */}
                                    <g>
                                        <rect x={CLI.x} y={CLI.y} width={CLI.w} height={CLI.h} className="fill-background stroke-border" />
                                        <Ticks {...CLI} lit />
                                        <text x={CLI.x + 10} y={CLI.y + 16} fontSize="8" letterSpacing="1.5" className="fill-muted-foreground">
                                            02 · CLI
                                        </text>
                                        <text x={CLI.x + 10} y={CLI.y + 34} fontSize="11" fontWeight="700" className="fill-foreground">
                                            pphat add skill
                                        </text>
                                        {STAGES.map((s, i) => {
                                            const cx = CLI.x + 8 + (i % 2) * 58;
                                            const cy = CLI.y + 46 + Math.floor(i / 2) * 28;
                                            const on = i === stage;
                                            return (
                                                <g key={s}>
                                                    <rect x={cx} y={cy} width="54" height="22" className={on ? "fill-foreground" : "fill-muted/50 stroke-border"} />
                                                    <text x={cx + 27} y={cy + 14} textAnchor="middle" fontSize="8.5" fontWeight={on ? 700 : 400} className={on ? "fill-background" : "fill-muted-foreground"}>
                                                        {s}
                                                    </text>
                                                </g>
                                            );
                                        })}
                                        {/* ports */}
                                        <rect x={CLI.x - 3} y={BUS - 3} width="6" height="6" className="fill-background stroke-muted-foreground" />
                                        <rect x={CLI.x + CLI.w - 3} y={BUS - 3} width="6" height="6" className="fill-background stroke-muted-foreground" />
                                    </g>

                                    {/* lockfile */}
                                    <g>
                                        <rect x={LOCK.x} y={LOCK.y} width={LOCK.w} height={LOCK.h} className="fill-background stroke-border" strokeDasharray={stage === 3 ? undefined : "3 3"} />
                                        <Ticks {...LOCK} s={4} lit={stage === 3} />
                                        <text x={LOCK.x + LOCK.w / 2} y={LOCK.y + 16} textAnchor="middle" fontSize="9" className={stage === 3 ? "fill-foreground" : "fill-muted-foreground"}>
                                            skills-lock.json
                                        </text>
                                    </g>

                                    {/* 03 targets */}
                                    {AGT.ys.map((y, i) => {
                                        const drawn = DRAWN_AGENTS[i];
                                        const lit = stage === 2 || (stage === 0 && !!drawn);
                                        const mark = drawn ? marks.get(drawn[0]) : undefined;
                                        const tx = AGT.x + (mark ? 38 : 10);
                                        // the folder line fits ~24 mono chars beside the logo
                                        const room = Math.max(4, Math.floor((AGT.x + AGT.w - 8 - tx) / 5.4) - (drawn?.[1].length ?? 0) - 1);
                                        return (
                                            <g key={y}>
                                                <rect x={AGT.x} y={y} width={AGT.w} height={AGT.h} className="fill-background stroke-border" strokeDasharray={drawn ? undefined : "3 3"} />
                                                <Ticks x={AGT.x} y={y} w={AGT.w} h={AGT.h} lit={lit} />
                                                {drawn ? (
                                                    <>
                                                        {mark && <Mark uid={uid} agent={mark} x={AGT.x + 10} y={y + 10} size={20} />}
                                                        <text x={tx} y={y + 17} fontSize="10.5" fontWeight="700" className="fill-foreground">
                                                            {drawn[0]}
                                                        </text>
                                                        <text x={AGT.x + AGT.w - 8} y={y + 17} textAnchor="end" fontSize="8" className="fill-muted-foreground/60">
                                                            -a {drawn[0]}
                                                        </text>
                                                        <text x={tx} y={y + 31} fontSize="9" className="fill-muted-foreground">
                                                            {drawn[1]}
                                                            {stage >= 2 && current ? <tspan fill={SKY}>{current.name.length > room ? `${current.name.slice(0, room - 1)}…` : current.name}/</tspan> : null}
                                                        </text>
                                                    </>
                                                ) : (
                                                    <>
                                                        <text x={AGT.x + 10} y={y + 16} fontSize="9.5" className="fill-muted-foreground">
                                                            +{agents - DRAWN_AGENTS.length} more agents
                                                        </text>
                                                        {rest.map((m, j) => (
                                                            <Mark key={m.id} uid={uid} agent={m} x={AGT.x + 10 + j * 18} y={y + 22} size={12} />
                                                        ))}
                                                        {rest.length > 0 && (
                                                            <text x={AGT.x + 14 + rest.length * 18} y={y + 32} fontSize="9" className="fill-muted-foreground/60">
                                                                …
                                                            </text>
                                                        )}
                                                    </>
                                                )}
                                            </g>
                                        );
                                    })}
                                    <text x={AGT.x} y={AGT.ys[3] + AGT.h + 18} fontSize="8" letterSpacing="1.5" className="fill-muted-foreground">
                                        03 · TARGETS
                                    </text>
                                </svg>
                            </div>

                            {/* detail A */}
                            <div className="dark mx-2 sm:mx-3 mb-2 sm:mb-3 border border-code-border bg-code text-code-foreground font-mono text-[11px] leading-[1.7]">
                                <div className="flex items-center gap-2 px-3 h-8 border-b border-code-border text-[9px] uppercase tracking-widest text-code-muted">
                                    <span className="flex items-center justify-center w-4 h-4 rounded-full border text-[8px] font-bold" style={{ color: SKY, borderColor: SKY }}>
                                        A
                                    </span>
                                    detail · <span className="normal-case tracking-normal text-code-foreground">{current?.name ?? "…"}</span>
                                    <span className="ml-auto tabular-nums">{current?.files.length ?? 0} files</span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] h-36">
                                    <pre className="p-3 overflow-auto border-b sm:border-b-0 sm:border-r border-code-border">
                                        <span style={{ color: SKY }}>{current?.name ?? "skill"}/</span>
                                        {"\n"}
                                        {current &&
                                            treeLines(current.files).map((l, i) => (
                                                <span key={i} className={l.dir || l.text.endsWith("SKILL.md") ? "text-code-foreground" : "text-code-muted"}>
                                                    {l.text}
                                                    {"\n"}
                                                </span>
                                            ))}
                                    </pre>
                                    <div className="p-3 overflow-hidden">
                                        {current && (
                                            <>
                                                <div>
                                                    <span className="text-code-muted">name: </span>
                                                    <span style={{ color: SKY }}>{current.name}</span>
                                                </div>
                                                <div className="text-code-muted">description: {">-"}</div>
                                                {/* wraps to the pane width, indented like a folded YAML block */}
                                                <p className="pl-[2ch] line-clamp-4">{current.description}</p>
                                                {current.invocable && (
                                                    <div>
                                                        <span className="text-code-muted">user-invocable: </span>true
                                                    </div>
                                                )}
                                            </>
                                        )}
                                    </div>
                                </div>
                                <div className="flex items-center gap-3 pl-3 pr-1 h-10 border-t border-code-border">
                                    <span className="text-code-muted select-none">$</span>
                                    <code className="flex-1 min-w-0 truncate text-code-muted">{focusedCmd}</code>
                                    {focusedCmd && <CopyButton text={focusedCmd} label={`Copy: ${focusedCmd}`} />}
                                </div>
                            </div>
                        </figure>
                    </div>
                </div>
            </div>
        </section>
    );
}
