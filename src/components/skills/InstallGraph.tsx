"use client";

import React, { useId } from "react";
import { Brackets } from "../Brackets";
import { CopyButton } from "../CopyCommand";
import type { Skill } from "@/lib/skills";

export const STAGES = ["detect", "fetch", "write", "lock"] as const;
export type Step = {
    /** Index into STAGES (0 = detect, 1 = fetch, 2 = write, 3 = lock). */
    stage: 0 | 1 | 2 | 3;
    /** Active agent index (0–2) when stepping through targets one by one. */
    agent?: number;
    /** Final settled state where every node and edge is complete. */
    done?: true;
    /** Duration this step holds before advancing (ms). */
    ms: number;
};

/** Sequential one-by-one timeline for a single skill install. */
export const STEPS: readonly Step[] = [
    // 01 detect: probe each target agent one by one
    { stage: 0, agent: 0, ms: 900 },
    { stage: 0, agent: 1, ms: 900 },
    { stage: 0, agent: 2, ms: 900 },
    // 02 fetch: clone skill from source repo into CLI
    { stage: 1, ms: 1500 },
    // 03 write: copy skill into each agent folder one by one
    { stage: 2, agent: 0, ms: 1300 },
    { stage: 2, agent: 1, ms: 1300 },
    { stage: 2, agent: 2, ms: 1300 },
    // 04 lock: record in skills-lock.json, then hold the finished graph
    { stage: 3, ms: 1400 },
    { stage: 3, done: true, ms: 2600 },
];

/** Agents the demo installs into (`-a`), with their project folders. */
const TARGETS = [
    ["claude", ".claude/skills/"],
    ["cursor", ".cursor/skills/"],
    ["copilot", ".github/skills/"],
] as const;
/** Skill colour from the home hero's Registry Flow. */
const SKY = "#38bdf8";
const SKY_SOFT = "rgba(56, 189, 248, 0.35)";
const EMERALD = "hsl(var(--primary))";

export type Specimen = Pick<Skill, "name" | "id" | "folder" | "description" | "invocable" | "files" | "category">;
/** An agent's real logo (data URI) with its ink on the light / dark page background. */
export type AgentMark = { id: string; name: string; mark: string; light: string; dark: string };

type State = "idle" | "seen" | "run" | "done";

/* ── graph geometry (viewBox 600 × 300) ─────────────────────────────── */
const SRC = { x: 12, y: 104, w: 156, h: 92 };
const CLI = { x: 224, y: 110, w: 132, h: 80 };
const LOCK = { x: 224, y: 238, w: 132, h: 44 };
const AG_X = 436;
const AG_W = 152;
const AG_H = 64;
const AG_Y = [14, 118, 222];

const mid = (b: { y: number; h: number }) => b.y + b.h / 2;
const W_FETCH = `M${SRC.x + SRC.w} ${mid(SRC)} H${CLI.x}`;
const W_LOCK = `M${CLI.x + CLI.w / 2} ${CLI.y + CLI.h} V${LOCK.y}`;
const wAgent = (i: number) => {
    const x0 = CLI.x + CLI.w;
    const y0 = mid(CLI);
    const y1 = AG_Y[i] + AG_H / 2;
    const cx = (x0 + AG_X) / 2;
    return `M${x0} ${y0} C${cx} ${y0} ${cx} ${y1} ${AG_X} ${y1}`;
};

const fit = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** Node frame: hairline box with a corner status marker and a header tag. */
function Node({ box, tag, state, children }: { box: { x: number; y: number; w: number; h: number }; tag: string; state: State; children: React.ReactNode }) {
    const stroke = state === "run" ? SKY : state === "done" ? EMERALD : state === "seen" ? SKY_SOFT : undefined;
    const opacity = state === "idle" ? 0.5 : state === "seen" ? 0.85 : 1;
    return (
        <g className="transition-opacity duration-500" opacity={opacity}>
            {/* fills first, outline last, so the header never covers the top edge */}
            <rect x={box.x} y={box.y} width={box.w} height={box.h} className="fill-code" />
            <rect x={box.x} y={box.y} width={box.w} height={14} className="fill-code-header" />
            <line x1={box.x} x2={box.x + box.w} y1={box.y + 14} y2={box.y + 14} className="stroke-code-border" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            <text x={box.x + 6} y={box.y + 10} className="fill-code-muted" fontSize={7} letterSpacing="0.15em">
                {tag}
            </text>
            {/* status: ✓ done, pulsing square while running, tinted square when detected, hollow square idle */}
            {state === "done" ? (
                <text x={box.x + box.w - 6} y={box.y + 10.5} textAnchor="end" fontSize={9} fill={EMERALD}>
                    ✓
                </text>
            ) : (
                <rect
                    x={box.x + box.w - 11}
                    y={box.y + 4.5}
                    width={5}
                    height={5}
                    fill={state === "run" ? SKY : "none"}
                    stroke={state === "seen" ? SKY : undefined}
                    strokeOpacity={state === "seen" ? 0.65 : undefined}
                    className={state === "run" ? "animate-pulse" : state === "seen" ? undefined : "stroke-code-muted"}
                    strokeWidth={state === "run" ? 0 : 0.75}
                />
            )}
            {children}
            <rect
                x={box.x}
                y={box.y}
                width={box.w}
                height={box.h}
                fill="none"
                className="stroke-code-border transition-[stroke] duration-500"
                style={stroke ? { stroke } : undefined}
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
            />
        </g>
    );
}

/** Edge: dashed while pending, faint sky while detected, sky with a travelling packet while active, solid emerald once done. */
function Edge({ d, state, tick, durationMs }: { d: string; state: State; tick: string; durationMs: number }) {
    const drawMs = Math.max(450, Math.round(durationMs * 0.8));
    return (
        <g>
            <path d={d} fill="none" className="stroke-code-border" strokeWidth={1} strokeDasharray={state === "idle" ? "3 3" : undefined} />
            {state === "seen" && <path d={d} fill="none" stroke={SKY} strokeOpacity={0.28} strokeWidth={1} />}
            {state === "done" && <path d={d} fill="none" stroke={EMERALD} strokeOpacity={0.45} strokeWidth={1} />}
            {state === "run" && (
                <g key={tick}>
                    <path
                        d={d}
                        pathLength={1}
                        fill="none"
                        stroke={SKY}
                        strokeWidth={1.25}
                        className="flow-draw"
                        style={{ animationDuration: `${drawMs}ms` }}
                    />
                    <rect
                        x={-3}
                        y={-3}
                        width={6}
                        height={6}
                        fill={SKY}
                        className="motion-reduce:hidden"
                        style={{
                            offsetPath: `path('${d}')`,
                            offsetRotate: "0deg",
                            animation: `wire-run ${drawMs}ms cubic-bezier(0.4, 0, 0.2, 1) forwards`,
                        }}
                    />
                </g>
            )}
        </g>
    );
}

/** An agent logo, drawn as an alpha mask over its dark-theme ink. */
function Logo({ agent, x, y, size, id }: { agent?: AgentMark; x: number; y: number; size: number; id: string }) {
    if (!agent) return null;
    return (
        <>
            <mask id={id} maskUnits="userSpaceOnUse" x={x} y={y} width={size} height={size} style={{ maskType: "alpha" }}>
                <image href={agent.mark} x={x} y={y} width={size} height={size} />
            </mask>
            <rect x={x} y={y} width={size} height={size} fill={agent.dark} mask={`url(#${id})`} />
        </>
    );
}

/**
 * Fig. 1 as a live graph of the install: source repo → `pphat add skill` → three agents,
 * with skills-lock.json hanging off the CLI. One stage per tick lights its edges
 * (detect → fetch → write → lock) and a log line under the graph narrates it.
 * The skills in the status bar are tabs: click one to replay its install.
 */
export default function InstallGraph({
    command,
    repo,
    total,
    agents,
    specimens,
    agentMarks,
    focus,
    step,
    onPick,
    onHover,
}: {
    /** How the CLI is called, e.g. "npx pphat". */
    command: string;
    repo: string;
    total: number;
    agents: number;
    specimens: Specimen[];
    agentMarks: AgentMark[];
    focus: number;
    /** Index into STEPS (0..STEPS.length - 1). */
    step: number;
    onPick: (i: number) => void;
    onHover: (paused: boolean) => void;
}) {
    const uid = useId().replace(/:/g, "");
    const marks = new Map(agentMarks.map(m => [m.id, m]));
    const current = specimens[focus];
    const name = current?.name ?? "skill";
    const id = current?.id ?? name;
    const nFiles = current?.files.length ?? 0;
    const cmd = `${command} add skill ${repo} --skill ${id} -a ${TARGETS.map(t => t[0]).join(" ")}`;
    const currentStep = STEPS[step] ?? STEPS[STEPS.length - 1];
    const stage = currentStep.stage;
    const activeAgent = currentStep.agent ?? -1;
    const finished = Boolean(currentStep.done);
    const more = Math.max(0, total - specimens.length);
    const tick = `${focus}-${step}`;

    // Node and edge states transform one by one across stages and across the three agents.
    const src: State = stage === 1 ? "run" : stage > 1 ? "done" : "idle";
    const cli: State = finished ? "done" : "run";
    const lock: State = finished ? "done" : stage === 3 ? "run" : "idle";
    const eFetch: State = stage === 1 ? "run" : stage > 1 ? "done" : "idle";
    const eLock: State = finished ? "done" : stage === 3 ? "run" : "idle";

    const agentState = (i: number): State => {
        if (stage === 0) return i === activeAgent ? "run" : i < activeAgent ? "seen" : "idle";
        if (stage === 1) return "seen";
        if (stage === 2) return i === activeAgent ? "run" : i < activeAgent ? "done" : "seen";
        return "done";
    };

    const edgeAgentState = (i: number): State => {
        if (stage === 0) return i === activeAgent ? "run" : i < activeAgent ? "seen" : "idle";
        if (stage === 1) return "idle";
        if (stage === 2) return i === activeAgent ? "run" : i < activeAgent ? "done" : "idle";
        return "done";
    };

    const logLine = (() => {
        if (stage === 0) {
            return (
                <>
                    detect{" "}
                    {TARGETS.map(([id], i) => (
                        <React.Fragment key={id}>
                            {i > 0 && " "}
                            <span
                                className={`transition-colors duration-300 ${
                                    i === activeAgent ? "text-code-foreground" : i < activeAgent ? "text-code-foreground/75" : "text-code-muted/45"
                                }`}
                            >
                                {id}
                            </span>
                        </React.Fragment>
                    ))}{" "}
                    · {agents} supported
                </>
            );
        }
        if (stage === 1) {
            return (
                <>
                    fetch {repo}/.agents/skills/<span style={{ color: SKY }}>{current?.folder ?? name}/</span> · {nFiles} file{nFiles === 1 ? "" : "s"}
                </>
            );
        }
        if (stage === 2) {
            const target = TARGETS[activeAgent] ?? TARGETS[0];
            return (
                <>
                    write <span style={{ color: SKY }}>{name}/</span> → <span className="text-code-foreground">{target[1]}</span> ({activeAgent + 1}/{TARGETS.length})
                </>
            );
        }
        if (!finished) {
            return (
                <>
                    record <span style={{ color: SKY }}>{name}</span> → <span className="text-code-foreground">skills-lock.json</span>
                </>
            );
        }
        return (
            <>
                <span className="text-primary">✓</span> added <span style={{ color: SKY }}>{name}</span> to {TARGETS.length} agents · skills-lock.json updated
            </>
        );
    })();
    const logKey = `${focus}-${stage}-${stage === 2 ? activeAgent : finished ? "done" : ""}`;

    return (
        <figure
            className="dark relative border border-code-border bg-code text-code-foreground min-w-0 font-mono"
            onMouseEnter={() => onHover(true)}
            onMouseLeave={() => onHover(false)}
            aria-label={`Install graph: ${repo} → pphat add skill → Claude Code, Cursor and Copilot, installing ${name}`}
        >
            <Brackets size={12} inset={-1} color="hsl(var(--muted-foreground) / 0.5)" />

            {/* title bar */}
            <figcaption className="flex items-center gap-3 px-3 h-9 border-b border-code-border text-[10px] uppercase tracking-widest text-code-muted">
                <span aria-hidden className="flex gap-1.5">
                    <span className="w-2 h-2 bg-code-border" />
                    <span className="w-2 h-2 bg-code-border" />
                    <span className="w-2 h-2 bg-code-border" />
                </span>
                <span className="text-code-foreground font-bold">fig. 1</span>
                <span className="truncate">install graph</span>
                <span className="ml-auto hidden sm:flex shrink-0">
                    {STAGES.map((s, i) => (
                        <span key={s} className={`px-1.5 border-l border-code-border first:border-l-0 tabular-nums ${i === stage ? "text-code-foreground font-bold" : i < stage ? "text-code-muted" : "text-code-muted/40"}`}>
                            {String(i + 1).padStart(2, "0")} {s}
                        </span>
                    ))}
                </span>
            </figcaption>

            {/* command */}
            <div className="relative flex items-start gap-2 px-4 pt-3.5 pb-3 pr-14 border-b border-dashed border-code-border text-[11px] leading-[1.7]">
                <span className="shrink-0 text-primary select-none">$</span>
                <code className="min-w-0 break-words">
                    {command} add skill {repo} <span className="text-code-muted">--skill</span> <span style={{ color: SKY }}>{id}</span> <span className="text-code-muted">-a</span> {TARGETS.map(t => t[0]).join(" ")}
                </code>
                <span className="absolute right-3 top-2.5">
                    <CopyButton text={cmd} label={`Copy: ${cmd}`} />
                </span>
            </div>

            {/* graph */}
            <div className="relative px-3 pt-3 bg-[radial-gradient(circle,var(--color-code-border)_1px,transparent_1px)] bg-size-[16px_16px]">
                <svg viewBox="0 0 600 300" className="block w-full h-auto font-mono" role="img" aria-hidden>
                    {/* edges under nodes */}
                    <Edge d={W_FETCH} state={eFetch} tick={tick} durationMs={currentStep.ms} />
                    {TARGETS.map((_, i) => (
                        <Edge key={i} d={wAgent(i)} state={edgeAgentState(i)} tick={tick} durationMs={currentStep.ms} />
                    ))}
                    <Edge d={W_LOCK} state={eLock} tick={tick} durationMs={currentStep.ms} />

                    {/* edge labels */}
                    <text x={(SRC.x + SRC.w + CLI.x) / 2} y={mid(SRC) - 6} textAnchor="middle" fontSize={7} className="fill-code-muted" letterSpacing="0.1em">
                        clone
                    </text>
                    <text x={CLI.x + CLI.w / 2 + 6} y={(CLI.y + CLI.h + LOCK.y) / 2 + 3} fontSize={7} className="fill-code-muted" letterSpacing="0.1em">
                        record
                    </text>

                    {/* source */}
                    <Node box={SRC} tag="SOURCE" state={src}>
                        <text x={SRC.x + 8} y={SRC.y + 30} fontSize={10} className="fill-code-foreground" fontWeight={700}>
                            {repo}
                        </text>
                        <text x={SRC.x + 8} y={SRC.y + 44} fontSize={8} className="fill-code-muted">
                            .agents/skills/
                        </text>
                        <text x={SRC.x + 8} y={SRC.y + 60} fontSize={9.5} fill={SKY}>
                            {fit(`${name}/`, 25)}
                        </text>
                        <text x={SRC.x + 8} y={SRC.y + 80} fontSize={7.5} className="fill-code-muted" letterSpacing="0.05em">
                            {nFiles} FILE{nFiles === 1 ? "" : "S"} · {total} SKILLS
                        </text>
                    </Node>

                    {/* cli */}
                    <Node box={CLI} tag="CLI" state={cli}>
                        <text x={CLI.x + 8} y={CLI.y + 32} fontSize={10} className="fill-code-foreground" fontWeight={700}>
                            pphat add skill
                        </text>
                        {/* stage cells */}
                        {STAGES.map((s, i) => {
                            const cw = (CLI.w - 16 - 6) / 4;
                            const x = CLI.x + 8 + i * (cw + 2);
                            const on = i === stage;
                            const past = i < stage || finished;
                            return (
                                <g key={s}>
                                    <rect x={x} y={CLI.y + 44} width={cw} height={14} fill={on && !finished ? SKY : past ? "hsl(var(--primary) / 0.18)" : "none"} className="stroke-code-border transition-colors duration-300" strokeWidth={1} vectorEffect="non-scaling-stroke" />
                                    <text x={x + cw / 2} y={CLI.y + 53.5} textAnchor="middle" fontSize={6.5} className={on && !finished ? "fill-code" : past ? "" : "fill-code-muted"} fill={past && !(on && !finished) ? EMERALD : undefined}>
                                        {String(i + 1).padStart(2, "0")}
                                    </text>
                                </g>
                            );
                        })}
                        <text x={CLI.x + 8} y={CLI.y + 72} fontSize={7.5} className="fill-code-muted" letterSpacing="0.1em">
                            {finished ? "DONE" : STAGES[stage].toUpperCase()}
                            {!finished && "…"}
                        </text>
                    </Node>

                    {/* lockfile */}
                    <Node box={LOCK} tag="LOCKFILE" state={lock}>
                        <text x={LOCK.x + 8} y={LOCK.y + 32} fontSize={9} className="fill-code-foreground">
                            skills-lock.json
                        </text>
                        {finished && (
                            <text x={LOCK.x + LOCK.w - 8} y={LOCK.y + 32} textAnchor="end" fontSize={9} fill={EMERALD}>
                                +1
                            </text>
                        )}
                    </Node>

                    {/* agents */}
                    {TARGETS.map(([id, dir], i) => {
                        const box = { x: AG_X, y: AG_Y[i], w: AG_W, h: AG_H };
                        const written = stage > 2 || (stage === 2 && i <= activeAgent);
                        return (
                            <Node key={id} box={box} tag={`AGENT ${String(i + 1).padStart(2, "0")}`} state={agentState(i)}>
                                <Logo agent={marks.get(id)} x={box.x + 8} y={box.y + 21} size={11} id={`${uid}-lg-${id}`} />
                                <text x={box.x + 24} y={box.y + 30} fontSize={10} className="fill-code-foreground" fontWeight={700}>
                                    {id}
                                </text>
                                <text x={box.x + box.w - 8} y={box.y + 30} textAnchor="end" fontSize={7} className="fill-code-muted">
                                    -a {id}
                                </text>
                                <text x={box.x + 8} y={box.y + 44} fontSize={8} className="fill-code-muted">
                                    {dir}
                                </text>
                                <text x={box.x + 8} y={box.y + 57} fontSize={8.5} fill={written ? SKY : undefined} className={`transition-opacity duration-500 ${written ? "" : "fill-code-muted"}`} opacity={written ? 1 : 0.5}>
                                    {written ? fit(`${name}/`, 27) : "…"}
                                </text>
                            </Node>
                        );
                    })}

                    {/* "+N more agents" hint under the targets column */}
                    <text x={AG_X + AG_W} y={298} textAnchor="end" fontSize={7} className="fill-code-muted" letterSpacing="0.1em">
                        +{Math.max(0, agents - TARGETS.length)} MORE AGENTS
                    </text>
                </svg>

                {/* log line narrating the current stage */}
                <div className="flex items-center gap-2 h-9 -mx-3 px-4 border-t border-dashed border-code-border text-[11px] text-code-muted bg-code/80 overflow-hidden whitespace-nowrap">
                    <span className="shrink-0 tabular-nums text-code-muted/60">[{String(stage + 1).padStart(2, "0")}/04]</span>
                    <span key={logKey} className="truncate animate-[term-line_0.25s_ease-out_both] motion-reduce:animate-none">
                        {logLine}
                    </span>
                    {!finished && <span aria-hidden className="inline-block w-[0.55em] h-[1.05em] bg-code-foreground/70 animate-pulse shrink-0" />}
                </div>
            </div>

            {/* status bar: the skills as tabs */}
            <div className="flex items-stretch h-8 border-t border-code-border text-[10px] uppercase tracking-widest text-code-muted">
                <span className="flex items-center px-3 border-r border-code-border shrink-0">skills</span>
                <div role="tablist" aria-label="Demo skill" className="flex items-stretch overflow-x-auto [scrollbar-width:none] min-w-0 flex-1 normal-case tracking-normal">
                    {specimens.map((s, i) => (
                        <button
                            key={s.id}
                            type="button"
                            role="tab"
                            aria-selected={i === focus}
                            onClick={() => onPick(i)}
                            className={`relative shrink-0 px-3 border-r border-code-border cursor-pointer ${i === focus ? "text-code-foreground bg-code-header" : "hover:text-code-foreground"}`}
                        >
                            {i === focus && <span aria-hidden className="absolute inset-x-0 top-0 h-px" style={{ background: SKY }} />}
                            {s.name}
                        </button>
                    ))}
                    {more > 0 && <span className="flex items-center px-3 shrink-0 text-code-muted/60">+{more} more</span>}
                </div>
            </div>
        </figure>
    );
}
