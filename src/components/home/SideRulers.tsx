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
 * `scroll` (right edge only) runs the ruler upward like a tape, its numbers counting on,
 * like the right ruler on the hero backdrop. It holds still under reduced motion.
 */
export function SideRulers({ edges = "sides", scroll = false }: { edges?: "sides" | "ends" | "top" | "bottom" | "left" | "right"; scroll?: boolean }) {
    if (scroll && edges === "right") return <ScrollingRuler />;
    return <StaticRulers edges={edges} />;
}

/** Px per second the scrolling ruler moves up (same as the hero's right ruler). */
const SPEED = 18;

/** A right-edge ruler that drifts upward forever; labels count on as each major tick passes. */
function ScrollingRuler() {
    const ref = useRef<HTMLDivElement>(null);
    const tape = useRef<HTMLDivElement>(null);
    const [length, setLength] = useState(0);
    const [base, setBase] = useState(0); // whole majors scrolled so far, in px

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const ro = new ResizeObserver(() => setLength(el.offsetHeight));
        ro.observe(el);
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => ro.disconnect();

        let raf = 0;
        let visible = true;
        let shift = 0;
        let last = performance.now();
        let lastBase = 0;
        const loop = (now: number) => {
            raf = requestAnimationFrame(loop);
            shift += (SPEED * Math.min(now - last, 100)) / 1000;
            last = now;
            const b = Math.floor(shift / MAJOR) * MAJOR;
            if (b !== lastBase) {
                lastBase = b;
                setBase(b);
            }
            if (tape.current) tape.current.style.transform = `translateY(${-(shift - b)}px)`;
        };
        const start = () => {
            if (raf || !visible || document.hidden) return;
            last = performance.now();
            raf = requestAnimationFrame(loop);
        };
        const stop = () => {
            cancelAnimationFrame(raf);
            raf = 0;
        };
        const io = new IntersectionObserver(([e]) => {
            visible = e.isIntersecting;
            if (visible) start();
            else stop();
        });
        io.observe(el);
        const onVis = () => (document.hidden ? stop() : start());
        document.addEventListener("visibilitychange", onVis);
        start();
        return () => {
            stop();
            ro.disconnect();
            io.disconnect();
            document.removeEventListener("visibilitychange", onVis);
        };
    }, []);

    // one extra major below the edge, so the tape never runs out as it slides up
    const marks: number[] = [];
    for (let p = MAJOR; p < length + MAJOR; p += MAJOR) marks.push(p);

    return (
        <div ref={ref} aria-hidden className="absolute inset-0 pointer-events-none select-none">
            <div className="absolute right-0 inset-y-0 w-12 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_40px,black_calc(100%-40px),transparent)]">
                <div ref={tape} className="absolute inset-x-0 top-0 will-change-transform" style={{ height: length + MAJOR }}>
                    <span className="absolute right-0 inset-y-0" style={ticks("down", 5, GAP)} />
                    <span className="absolute right-0 inset-y-0" style={ticks("down", 10, MAJOR)} />
                    {marks.map(y => (
                        <span key={y} className={`${LABEL} right-3.5 -translate-y-1/2`} style={{ top: y }}>
                            {String(y + base).padStart(4, "0")}
                        </span>
                    ))}
                </div>
            </div>
        </div>
    );
}

function StaticRulers({ edges }: { edges: "sides" | "ends" | "top" | "bottom" | "left" | "right" }) {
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
