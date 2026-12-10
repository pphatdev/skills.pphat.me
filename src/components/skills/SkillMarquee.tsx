import Link from "next/link";
import { skillPath, type Skill } from "@/lib/skills";

type Item = Pick<Skill, "name" | "category" | "invocable">;

/** Each half of a track must be wider than the viewport, so short lists repeat until it is. */
const MIN_ITEMS = 14;

const fill = (items: Item[]) => {
    if (!items.length) return [];
    const out = [...items];
    while (out.length < MIN_ITEMS) out.push(...items);
    return out;
};

function Track({ items, reverse, duration }: { items: Item[]; reverse?: boolean; duration: number }) {
    const half = fill(items);
    return (
        <div className="marquee-row group/row relative flex overflow-hidden border-y border-border/60 -mt-px">
            <ul
                className="marquee-track flex shrink-0 min-w-max group-hover/row:[animation-play-state:paused]"
                style={{ animation: `marquee ${duration}s linear infinite${reverse ? " reverse" : ""}` }}
            >
                {[...half, ...half].map((s, i) => (
                    <li key={i} aria-hidden={i >= half.length || undefined} className="flex items-center border-r border-border/60">
                        <Link
                            href={skillPath(s.name)}
                            tabIndex={i >= half.length ? -1 : undefined}
                            className="group/chip flex items-center gap-3 px-6 py-4 font-mono text-sm text-muted-foreground hover:text-foreground hover:bg-card/60 transition-colors whitespace-nowrap"
                        >
                            <span className="text-primary/70 group-hover/chip:text-primary">{s.invocable ? "/" : "./"}</span>
                            {s.name}
                            <span className="text-[10px] uppercase tracking-widest text-muted-foreground/50">{s.category}</span>
                        </Link>
                    </li>
                ))}
            </ul>
        </div>
    );
}

/**
 * One scrolling line of skill names. The page uses two: the first half of the skills along
 * the bottom of the hero drifting left → right, and the second half just under it drifting
 * right → left. Hover pauses a line; each name links to its page.
 */
export default function SkillMarquee({ skills, reverse = false, id, className = "" }: { skills: Item[]; reverse?: boolean; id?: string; className?: string }) {
    if (!skills.length) return null;
    return (
        <div id={id} aria-label="All skills" role="region" className={`relative [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)] ${className}`}>
            <Track items={skills} reverse={reverse} duration={Math.max(40, fill(skills).length * 4)} />
        </div>
    );
}
