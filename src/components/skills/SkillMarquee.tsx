import Link from "next/link";
import { skillPath, type Skill } from "@/lib/skills";

type Item = Pick<Skill, "name" | "id" | "category" | "invocable">;
/** A line item: a catalog skill, or (with `href`) one elsewhere, with `tag` in place of its category. */
type LineItem = Pick<Skill, "name" | "id"> & Partial<Pick<Skill, "category" | "invocable">> & { href?: string; tag?: string };

/** Each half of a track must be wider than the viewport, so short lists repeat until it is. */
const MIN_ITEMS = 14;

const fill = <T,>(items: T[]) => {
    if (!items.length) return [];
    const out = [...items];
    while (out.length < MIN_ITEMS) out.push(...items);
    return out;
};

function Track({ items, reverse, duration }: { items: LineItem[]; reverse?: boolean; duration: number }) {
    const half = fill(items);
    return (
        <div className="marquee-row group/row relative flex overflow-hidden border-y border-border/60 -mt-px">
            <ul
                className="marquee-track flex shrink-0 min-w-max group-hover/row:[animation-play-state:paused]"
                style={{ animation: `marquee ${duration}s linear infinite${reverse ? " reverse" : ""}` }}
            >
                {[...half, ...half].map((s, i) => {
                    const chip = "group/chip flex items-center gap-3 px-6 py-4 font-mono text-sm text-muted-foreground hover:text-foreground hover:bg-card/60 transition-colors whitespace-nowrap";
                    const tabIndex = i >= half.length ? -1 : undefined;
                    const inner = (
                        <>
                            <span className="text-primary/70 group-hover/chip:text-primary">{s.invocable ? "/" : "./"}</span>
                            {s.name}
                            <span className="text-[10px] uppercase tracking-widest text-muted-foreground/50">{s.tag ?? s.category}</span>
                        </>
                    );
                    return (
                        <li key={i} aria-hidden={i >= half.length || undefined} className="flex items-center border-r border-border/60">
                            {s.href ? (
                                <a href={s.href} target="_blank" rel="noopener noreferrer nofollow" tabIndex={tabIndex} className={chip}>
                                    {inner}
                                </a>
                            ) : (
                                <Link href={skillPath(s.id)} tabIndex={tabIndex} className={chip}>
                                    {inner}
                                </Link>
                            )}
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

/**
 * One scrolling line of skill names. The page uses two: the first half of the skills along
 * the bottom of the hero drifting left → right, and the second half just under it drifting
 * right → left. Hover pauses a line; each name links to its page.
 */
export default function SkillMarquee({ skills, reverse = false, id, label = "All skills", className = "" }: { skills: LineItem[]; reverse?: boolean; id?: string; label?: string; className?: string }) {
    if (!skills.length) return null;
    return (
        <div id={id} aria-label={label} role="region" className={`relative [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)] ${className}`}>
            <Track items={skills} reverse={reverse} duration={Math.max(40, fill(skills).length * 4)} />
        </div>
    );
}

/** Each half of a vertical track repeats until it's at least this many items (taller than the screen). */
const MIN_ITEMS_Y = 24;

/**
 * A vertical strip of skill names set as vertical text, scrolling up (or down with
 * `reverse`). Sits in a side gutter, sticky to the viewport, so it runs beside long pages.
 * Purely decorative: no pointer events, no links, hidden from assistive tech.
 */
/** Column width, type size and drift per name for each size (smaller names travel faster per name). */
const COLUMN = {
    "7xl": { width: "w-20", text: "text-7xl", seconds: 26 },
    "3xl": { width: "w-12", text: "text-3xl", seconds: 12 },
} as const;

export function SkillColumn({ skills, reverse = false, size = "7xl", className = "" }: { skills: Item[]; reverse?: boolean; size?: keyof typeof COLUMN; className?: string }) {
    const col = COLUMN[size];
    if (!skills.length) return null;
    const half: Item[] = [...skills];
    while (half.length < MIN_ITEMS_Y) half.push(...skills);
    return (
        <div aria-hidden className={`absolute inset-y-0 ${col.width} pointer-events-none select-none ${className}`}>
            <div className="sticky top-0 h-svh overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_12%,black_88%,transparent)]">
                <ul className="marquee-track-y flex flex-col items-center" style={{ animation: `marquee-y ${half.length * col.seconds}s linear infinite${reverse ? " reverse" : ""}` }}>
                    {[...half, ...half].map((s, i) => (
                        <li key={i} className="flex flex-col items-center">
                            {/* hairline segment joining this name to the previous one: one unbroken line down the column */}
                            <span className="w-px h-6 bg-border" />
                            <span className={`block py-2 [writing-mode:vertical-rl] rotate-180 font-mono font-bold ${col.text} leading-none tracking-tight uppercase text-muted-foreground/35 whitespace-nowrap`}>
                                <span className="text-primary/50">{s.invocable ? "/" : "./"}</span>
                                {` ${s.name}`}
                            </span>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
}
