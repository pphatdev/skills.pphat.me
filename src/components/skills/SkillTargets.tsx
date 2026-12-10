import { Brackets } from "../Brackets";
import { SideRulers } from "../home/SideRulers";
import type { CSSProperties } from "react";
import { getAgentBrands } from "@/lib/skills";
import { REGISTRY_URL } from "@/lib/site";

/** Empty cells left in the last row (2 columns from sm, 3 from lg), filled by one spacer. */
const SPAN_SM = ["sm:hidden", "sm:col-span-1"];
const SPAN_LG = ["lg:hidden", "lg:col-span-1", "lg:col-span-2"];

/** "Roo Code" → "RC", "AiderDesk" → "AD", "Droid" → "DR": a neutral mark for agents with no published logo. */
const monogram = (name: string) => {
    const words = name.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[^A-Za-z0-9 ]/g, "").split(/\s+/).filter(Boolean);
    return (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)).toUpperCase();
};

const STEPS = [
    ["detect", "Finds the agents configured in your project, or uses the ones you pass with -a."],
    ["fetch", "Clones the repo and reads each SKILL.md's name and description."],
    ["write", "Copies the skill folders into each agent's skills directory."],
    ["lock", "Records the source and content hash in skills-lock.json."],
] as const;

/**
 * Where skills land: the install pipeline as four numbered steps, then a hairline table
 * of every agent the CLI supports with its `-a` id and project skills folder.
 */
export default async function SkillTargets() {
    const agents = await getAgentBrands();
    const n = agents.length;

    return (
        <section id="targets" className="relative py-16 sm:py-20">
            <SideRulers edges="top" scroll reverse />
            <div className="container mx-auto max-w-6xl px-4 sm:px-6 flex flex-col gap-10">
                <div className="flex flex-col gap-3 max-w-xl">
                    <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-muted-foreground">
                        <span className="text-primary">{"//"}</span> targets
                    </span>
                    <h2 className="text-4xl sm:text-5xl font-display font-normal uppercase leading-[1.05] text-foreground">Installs where your agent looks</h2>
                    <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                        One command, {n} agents. Each skill is copied into the folder its agent reads, and the lockfile keeps your team on the same revision.
                    </p>
                </div>

                {/* pipeline */}
                <ol className="relative grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-border border border-border">
                    <Brackets size={10} inset={-1} />
                    {STEPS.map(([title, text], i) => (
                        <li key={title} className="flex flex-col gap-2 p-5 bg-background">
                            <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                                <span className="tabular-nums text-muted-foreground/60">[{String(i + 1).padStart(2, "0")}]</span> {title}
                            </span>
                            <span className="text-[13px] leading-relaxed text-muted-foreground">{text}</span>
                        </li>
                    ))}
                </ol>

                {/* agent table */}
                <div className="relative border border-border bg-card/40">
                    <Brackets size={12} inset={-1} />
                    <div className="flex items-center gap-2 px-4 h-10 border-b border-dashed border-border font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                        <span className="text-foreground font-bold">agents</span>
                        <span className="text-muted-foreground/50">/</span>
                        <span>project directory</span>
                        <span className="ml-auto tabular-nums">{String(n).padStart(2, "0")}</span>
                    </div>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-border font-mono">
                        {agents.map(a => (
                            <li
                                key={a.id}
                                style={{ "--ink-l": a.light, "--ink-d": a.dark } as CSSProperties}
                                className="group relative flex items-center gap-3 pl-3 pr-4 h-14 bg-background text-xs transition-colors hover:bg-muted/30"
                            >
                                {/* brand edge on hover */}
                                <span aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-(--ink-l) dark:bg-(--ink-d) opacity-0 group-hover:opacity-100 transition-opacity" />
                                <span
                                    aria-hidden
                                    title={a.mark ? `${a.name}${a.brand ? ` · ${a.brand}` : ""}` : undefined}
                                    className="relative shrink-0 flex items-center justify-center w-8 h-8 border border-border bg-muted/40"
                                >
                                    {a.mark ? (
                                        <span
                                            className="w-4.5 h-4.5 bg-(--ink-l) dark:bg-(--ink-d)"
                                            style={{ maskImage: `url("${a.mark}")`, WebkitMaskImage: `url("${a.mark}")`, maskSize: "contain", WebkitMaskSize: "contain", maskRepeat: "no-repeat", WebkitMaskRepeat: "no-repeat", maskPosition: "center" }}
                                        />
                                    ) : (
                                        <span className="text-[10px] font-bold tracking-tight text-muted-foreground">{monogram(a.name)}</span>
                                    )}
                                </span>
                                <span className="flex flex-col min-w-0">
                                    <span className="font-bold text-foreground truncate">{a.name}</span>
                                    <span className="text-[10px] text-muted-foreground/70">-a {a.id}</span>
                                </span>
                                <code className="ml-auto shrink-0 px-1.5 border border-border text-[10px] text-muted-foreground">{a.dir}/</code>
                            </li>
                        ))}
                        {/* fills the rest of the last row instead of leaving bare grid */}
                        <li
                            aria-hidden
                            className={`hidden sm:flex items-center justify-end px-4 h-14 bg-background bg-[repeating-linear-gradient(135deg,transparent_0_6px,hsl(var(--border))_6px_7px)] text-[10px] uppercase tracking-widest text-muted-foreground/60 ${SPAN_SM[(2 - (n % 2)) % 2]} ${SPAN_LG[(3 - (n % 3)) % 3]}`}
                        >
                            end · {String(n).padStart(2, "0")} / {String(n).padStart(2, "0")}
                        </li>
                    </ul>
                    <p className="px-4 py-2 border-t border-dashed border-border font-mono text-[9px] uppercase tracking-widest text-muted-foreground/60">
                        logos: simple icons (cc0) · marks belong to their owners · monogram where no mark is published
                    </p>
                </div>

                <div className="flex flex-wrap gap-x-6 gap-y-2 font-mono text-xs text-muted-foreground">
                    <a href={`${REGISTRY_URL}/docs/skills/management`} className="hover:text-foreground transition-colors">
                        cli reference →
                    </a>
                    <a href={`${REGISTRY_URL}/docs/skills/lockfile`} className="hover:text-foreground transition-colors">
                        the lockfile →
                    </a>
                    <a href="https://github.com/pphatdev/skills" target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors">
                        pphatdev/skills ↗
                    </a>
                </div>
            </div>
        </section>
    );
}
