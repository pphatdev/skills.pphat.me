"use client";

import React, { useEffect, useRef, useState } from "react";

const GAP = 24; // minor tick every 24px (same grid as the hero's TechField)
const MAJOR = GAP * 4; // major tick + label every 96px
const INK = "hsl(var(--muted-foreground) / 0.3)";

/** Repeating 1px ticks of `len` px, every `period` px, running along `dir`. */
const ticks = (dir: "down" | "right", len: number, period: number): React.CSSProperties =>
    dir === "down"
        ? { width: len, backgroundImage: `repeating-linear-gradient(to bottom, ${INK} 0 1px, transparent 1px ${period}px)` }
        : { height: len, backgroundImage: `repeating-linear-gradient(to right, ${INK} 0 1px, transparent 1px ${period}px)` };

const LABEL = "hidden md:block absolute font-mono text-[9px] leading-none text-muted-foreground/30 tabular-nums";

/**
 * Numbered rulers on the edges of a `relative` section, matching the rulers on
 * the hero backdrop: a tick every 24px, a longer tick with a 4-digit pixel label
 * every 96px. Labels hide below `md` to keep clear of content.
 *  - edges="sides" (default): down the left and right edges, measuring top → bottom.
 *  - edges="ends": along the top and bottom edges, measuring left → right.
 *  - edges="top" / "bottom": along that one edge only.
 *  - edges="left" / "right": down that one edge only.
 */
export function SideRulers({ edges = "sides" }: { edges?: "sides" | "ends" | "top" | "bottom" | "left" | "right" }) {
    const ref = useRef<HTMLDivElement>(null);
    const [length, setLength] = useState(0);
    const vertical = edges === "sides" || edges === "left" || edges === "right";

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const ro = new ResizeObserver(() => setLength(vertical ? el.offsetHeight : el.offsetWidth));
        ro.observe(el);
        return () => ro.disconnect();
    }, [vertical]);

    const marks: number[] = [];
    for (let p = MAJOR; p < length - 20; p += MAJOR) marks.push(p);

    if (vertical) {
        const left = edges !== "right";
        const right = edges !== "left";
        return (
            <div ref={ref} aria-hidden className="absolute inset-0 pointer-events-none select-none">
                {left && <span className="absolute left-0 inset-y-0" style={ticks("down", 5, GAP)} />}
                {left && <span className="absolute left-0 inset-y-0" style={ticks("down", 10, MAJOR)} />}
                {right && <span className="absolute right-0 inset-y-0" style={ticks("down", 5, GAP)} />}
                {right && <span className="absolute right-0 inset-y-0" style={ticks("down", 10, MAJOR)} />}
                {marks.map(y => {
                    const label = String(y).padStart(4, "0");
                    return (
                        <React.Fragment key={y}>
                            {left && <span className={`${LABEL} left-3.5 -translate-y-1/2`} style={{ top: y }}>{label}</span>}
                            {right && <span className={`${LABEL} right-3.5 -translate-y-1/2`} style={{ top: y }}>{label}</span>}
                        </React.Fragment>
                    );
                })}
            </div>
        );
    }

    const top = edges !== "bottom";
    const bottom = edges !== "top";
    return (
        <div ref={ref} aria-hidden className="absolute inset-0 pointer-events-none select-none">
            {top && (
                <>
                    <span className="absolute top-0 inset-x-0" style={ticks("right", 5, GAP)} />
                    <span className="absolute top-0 inset-x-0" style={ticks("right", 10, MAJOR)} />
                </>
            )}
            {bottom && (
                <>
                    <span className="absolute bottom-0 inset-x-0" style={ticks("right", 5, GAP)} />
                    <span className="absolute bottom-0 inset-x-0" style={ticks("right", 10, MAJOR)} />
                </>
            )}
            {marks.map(x => {
                const label = String(x).padStart(4, "0");
                return (
                    <React.Fragment key={x}>
                        {top && <span className={`${LABEL} top-3.5 -translate-x-1/2`} style={{ left: x }}>{label}</span>}
                        {bottom && <span className={`${LABEL} bottom-3.5 -translate-x-1/2`} style={{ left: x }}>{label}</span>}
                    </React.Fragment>
                );
            })}
        </div>
    );
}
