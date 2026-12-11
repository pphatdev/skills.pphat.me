import React from "react";
import { Brackets } from "./Brackets";
import { TechField } from "./home/TechField";

type Tone = "missing" | "fault";

const TONE: Record<Tone, { dot: string; text: string; label: string }> = {
    missing: { dot: "bg-amber-500 dark:bg-amber-400", text: "text-amber-600 dark:text-amber-400", label: "sheet missing" },
    fault: { dot: "bg-red-500 dark:bg-red-400", text: "text-red-600 dark:text-red-400", label: "render fault" },
};

/**
 * An error page drawn like the home hero: a technical drawing whose title strip says
 * what went wrong. The code is set huge in the dot-matrix face with dimension lines
 * around it; `terminal` (a CLI-style readout) sits beside it on wide screens.
 */
export function ErrorSheet({
    code,
    sheet,
    tone,
    eyebrow,
    title,
    children,
    actions,
    terminal,
}: {
    code: string;
    /** Drawing number in the title strip, e.g. "err-404". */
    sheet: string;
    tone: Tone;
    eyebrow: string;
    title: string;
    children: React.ReactNode;
    actions: React.ReactNode;
    terminal: React.ReactNode;
}) {
    const t = TONE[tone];
    return (
        <main className="isolate relative flex-1 flex flex-col overflow-hidden border-b border-border/60">
            <div aria-hidden className="absolute inset-0 -z-10">
                <TechField className="mask-[linear-gradient(to_bottom,black_55%,transparent)]" />
            </div>

            {/* drawing title strip */}
            <div className="relative z-10 border-b border-dashed border-border bg-background/70 backdrop-blur-sm font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                <div className="container mx-auto max-w-6xl px-4 sm:px-6 flex items-stretch h-9 overflow-x-auto [scrollbar-width:none]">
                    {[
                        ["dwg", sheet],
                        ["title", t.label],
                        ["sheet", "-- / 01"],
                        ["scale", "n / a"],
                    ].map(([k, v], i) => (
                        <span key={k} className={`flex items-center gap-2 shrink-0 px-3 ${i ? "border-l border-dashed border-border" : "pl-0"}`}>
                            <span className="text-muted-foreground/60">{k}</span>
                            <span className="text-foreground">{v}</span>
                        </span>
                    ))}
                    <span className={`ml-auto flex items-center gap-2 shrink-0 pl-3 ${t.text}`}>
                        <span className={`w-1.5 h-1.5 ${t.dot} motion-safe:animate-pulse`} />
                        {tone === "missing" ? "404" : "error"}
                    </span>
                </div>
            </div>

            <div className="flex-1 flex flex-col justify-center py-14 sm:py-20">
                <div className="container mx-auto max-w-6xl px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-12 lg:gap-16 items-center">
                    <div className="flex flex-col gap-6 min-w-0">
                        <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-muted-foreground">
                            <span className="text-primary">{"//"}</span> {eyebrow}
                        </span>

                        {/* the code with drawing dimension lines */}
                        <div aria-hidden className="relative self-start select-none pl-6 pb-7">
                            <span className="block font-display text-[6.5rem] sm:text-[9rem] leading-[0.85] text-foreground">{code}</span>
                            {/* vertical dimension */}
                            <span className="absolute left-0 top-0 bottom-7 w-px bg-border" />
                            <span className="absolute left-[-3px] top-0 w-[7px] h-px bg-muted-foreground/60" />
                            <span className="absolute left-[-3px] bottom-7 w-[7px] h-px bg-muted-foreground/60" />
                            {/* horizontal dimension */}
                            <span className="absolute left-6 right-0 bottom-2 h-px bg-border" />
                            <span className="absolute left-6 bottom-[5px] w-px h-[7px] bg-muted-foreground/60" />
                            <span className="absolute right-0 bottom-[5px] w-px h-[7px] bg-muted-foreground/60" />
                            <span className="absolute left-1/2 -translate-x-1/2 bottom-0 px-2 bg-background font-mono text-[9px] uppercase tracking-widest text-muted-foreground">
                                {t.label}
                            </span>
                        </div>

                        <h1 className="text-3xl sm:text-4xl font-display font-normal uppercase leading-[1.1] text-foreground">{title}</h1>
                        <div className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-xl">{children}</div>
                        <div className="flex flex-wrap gap-2 font-mono text-xs">{actions}</div>
                    </div>

                    <div className="relative min-w-0">
                        <Brackets size={12} inset={-6} />
                        {terminal}
                    </div>
                </div>
            </div>
        </main>
    );
}

/** Button styles shared by the error pages' actions. */
export const PRIMARY_ACTION = "group inline-flex items-center gap-2 h-10 px-4 bg-foreground text-background font-bold hover:bg-foreground/90 transition-colors cursor-pointer";
export const GHOST_ACTION = "inline-flex items-center gap-2 h-10 px-4 border border-border text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors cursor-pointer";

/** The dark CLI panel beside the code. */
export function Terminal({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <div className="dark border border-code-border bg-code text-code-foreground font-mono shadow-2xl shadow-black/30">
            <div className="flex items-center gap-3 h-9 px-3 border-b border-code-border text-[10px] uppercase tracking-widest text-code-muted">
                <span className="flex gap-1.5" aria-hidden>
                    <span className="w-2 h-2 border border-code-border" />
                    <span className="w-2 h-2 border border-code-border" />
                    <span className="w-2 h-2 border border-code-border" />
                </span>
                {title}
            </div>
            <div className="px-4 py-4 text-xs sm:text-[13px] leading-relaxed space-y-1.5 overflow-x-auto">{children}</div>
        </div>
    );
}
