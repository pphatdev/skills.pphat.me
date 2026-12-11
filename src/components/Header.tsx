"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ThemeToggle from "./ThemeToggle";
import { GithubIcon } from "./icons/github";
import { NpmIcon } from "./icons/npm";
import { Brackets } from "./Brackets";

/** `dockHidden`: left off the rail on docked screens, where the right dock (RightDock) has it. */
const links: { label: string; href: string; exact?: boolean; dockHidden?: boolean }[] = [
    { label: "Skill", href: "/", exact: true },
    { label: "Explore", href: "/explore" },
    { label: "Doc", href: "https://registry.pphat.me/docs/skills/overview" },
    { label: "Registry", href: "https://registry.pphat.me" },
    { label: "Submit", href: "/submit", dockHidden: true },
];

const GITHUB_URL = "https://github.com/pphatdev/skills";
const NPM_URL = "https://www.npmjs.com/package/@pphatdev/registry";
const index = (i: number) => String(i + 1).padStart(2, "0");
/** Dock rail: the hairline segment drawn in each gap between labels (hidden on the bar). */
const SEG = "hidden dock:block self-center w-5 h-px bg-border";
const SEG_SM = "hidden dock:block self-center w-2 h-px bg-border";
/*
 * Rail ⇄ bar morph runs in two steps: swing (rotate + top) and slide (left + translate).
 * Base timings below are scaled per move by the scroll speed (see `speedScale`).
 */
const EASE = "cubic-bezier(0.65,0,0.35,1)";
const SWING_MS = 450;
const SLIDE_MS = 500;
const swing = (ms: number, delay: number) => `top ${ms}ms ${EASE} ${delay}ms, rotate ${ms}ms ${EASE} ${delay}ms`;
const slide = (ms: number, delay: number) => `left ${ms}ms ${EASE} ${delay}ms, translate ${ms}ms ${EASE} ${delay}ms`;

/**
 * Duration multiplier from scroll speed (px/ms): a page that has stopped or is
 * drifting gets a relaxed move (1.3×); a normal wheel scroll (~1 px/ms) about the
 * base speed; a fast fling or section jump (≥ 6 px/ms) the quickest move (0.35×).
 */
const speedScale = (v: number) => Math.min(1.3, Math.max(0.35, 1.3 / (1 + 0.35 * v)));

/** Recent scroll speed in px/ms (smoothed; 0 once the page has been still for 250ms). */
function useScrollSpeed() {
    const s = useRef({ y: 0, t: 0, v: 0 });
    useEffect(() => {
        const st = s.current;
        st.y = window.scrollY;
        st.t = performance.now();
        const onScroll = () => {
            const now = performance.now();
            const dt = Math.max(1, now - st.t);
            const v = Math.abs(window.scrollY - st.y) / dt;
            st.v = dt > 200 ? v : st.v * 0.6 + v * 0.4;
            st.y = window.scrollY;
            st.t = now;
        };
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);
    return useCallback(() => (performance.now() - s.current.t > 250 ? 0 : s.current.v), []);
}

type Mode = "left" | "top" | "right";

/** Pages that dock the nav on the left rail only while their `#hero` is on screen (none here). */
const LEFT_RAIL_PAGES: string[] = [];
/** Pages (and their sub-pages) that keep the nav on the left rail the whole way down: every page. */
const ALWAYS_LEFT_PAGES = ["/"];

/** Home sections that park the nav on the right rail while they span the middle of the screen. */
const RIGHT_RAIL_SECTIONS = ["playground", "faq", "footer"];

/**
 * Where the home nav sits, from the scroll position:
 *  - left:  the hero is still on screen (its bottom edge is below the bar).
 *  - right: a right-rail section (playground, FAQ handbook or footer) spans the
 *           middle of the screen.
 *  - top:   anywhere else.
 */
function useNavMode(enabled: boolean, rightRail: boolean): Mode {
    const [mode, setMode] = useState<Mode>("left");
    useEffect(() => {
        if (!enabled) return;
        let frame = 0;
        const update = () => {
            frame = 0;
            const hero = document.getElementById("hero")?.getBoundingClientRect();
            const mid = window.innerHeight / 2;
            const onRight = rightRail && RIGHT_RAIL_SECTIONS.some(id => {
                const r = document.getElementById(id)?.getBoundingClientRect();
                return !!r && r.top <= mid && r.bottom >= mid;
            });
            if (hero && hero.bottom > 80) setMode("left");
            else if (onRight) setMode("right");
            else setMode("top");
        };
        const onScroll = () => {
            if (!frame) frame = requestAnimationFrame(update);
        };
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll);
        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("resize", onScroll);
        };
    }, [enabled, rightRail]);
    return enabled ? mode : "top";
}

/** Time one move takes (slide + swing, overlapped). */
const MOVE_MS = SLIDE_MS + SWING_MS - 50;
/** How long a new position must hold before the bar reacts (skips sections scrolled straight past). */
const SETTLE_MS = 140;

/**
 * Turns the scroll-driven target into a calm sequence of moves:
 *  - waits until the target has held for SETTLE_MS,
 *  - never starts a move while the previous one is still running,
 *  - goes left ⇄ right through the top bar, so the pivot only changes while flat.
 * Fast scrolling or jumping to a section therefore plays whole moves, one after another.
 */
function useSequencedMode(target: Mode, getSpeed: () => number) {
    const [move, setMove] = useState<{ mode: Mode; k: number }>({ mode: target, k: 1 });
    const busyUntil = useRef(0);
    const shown = move.mode;
    useEffect(() => {
        if (shown === target) return;
        const next: Mode = shown !== "top" && target !== "top" ? "top" : target;
        const wait = Math.max(SETTLE_MS * speedScale(getSpeed()), busyUntil.current - Date.now());
        const t = setTimeout(() => {
            // Speed is read as the move starts, so it matches how the page is moving now.
            const k = speedScale(getSpeed());
            busyUntil.current = Date.now() + MOVE_MS * k;
            setMove({ mode: next, k });
        }, wait);
        return () => clearTimeout(t);
    }, [target, shown, getSpeed]);
    return move;
}

/** Layout width of the bar (unaffected by rotation), used to place the rails. */
function useWidth<T extends HTMLElement>() {
    const ref = useRef<T>(null);
    const [width, setWidth] = useState<number | null>(null);
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const ro = new ResizeObserver(() => setWidth(el.offsetWidth));
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    return [ref, width] as const;
}

/**
 * Follows `mode`, but switches only after a short fade so the icon group and the
 * indicator can change places while invisible.
 */
function useLayout(mode: Mode) {
    const [layout, setLayout] = useState(mode);
    const [fading, setFading] = useState(false);
    useEffect(() => {
        if (layout === mode) {
            const t = setTimeout(() => setFading(false), 0);
            return () => clearTimeout(t);
        }
        const fadeOut = setTimeout(() => setFading(true), 0);
        const swap = setTimeout(() => {
            setLayout(mode);
            setFading(false);
        }, 160);
        return () => {
            clearTimeout(fadeOut);
            clearTimeout(swap);
        };
    }, [mode, layout]);
    return { layout, fading };
}

/*
 * Positions (dock only for the rails). Both rails are the bar turned -90°, so text
 * reads bottom → top. Left rail pivots on the bar's top-left corner, right rail on
 * its bottom-right corner, so each swings out of the matching top corner.
 */
/*
 * Every position is rounded to a whole pixel (CSS `round()`), and the bar's width is kept
 * even (see `evenWidth`), so rotated text never lands on a half pixel and stays crisp.
 */
const PLACE: Record<Mode, string> = {
    top: "",
    left: "dock:left-6 dock:top-[round(calc(50vh+var(--nav-w)/2),1px)] dock:-rotate-90 dock:translate-x-0",
    right: "dock:left-[round(calc(100%-24px-var(--nav-w)),1px)] dock:top-[round(calc(50vh-48px-var(--nav-w)/2),1px)] dock:-rotate-90 dock:translate-x-0",
};

/**
 * Navigation: one bar that moves between three positions.
 *  - top:   horizontal, centred at the top of the screen (every page, every size).
 *  - left:  home while the hero is on screen; /icons all the way down: a rail 24px from the left edge.
 *  - right: home, from the playground through the footer: a rail 24px
 *           from the right edge.
 * Rails exist only on wide, tall screens (`dock` variant: ≥82rem × ≥680px).
 * The left rail reads bottom → top (Blog at the top, Home, then theme, GitHub + npm).
 * The right rail is the same rail flipped 180°: it reads top → bottom (Home at the
 * top, Blog, then theme, GitHub + npm). Each keeps the indicator on its outer edge, and
 * the icons counter-rotate to stay upright.
 * Into a rail: slide to that top corner, then swing down. Out of a rail: the same
 * steps backwards. On the right the menu links flip 180° instantly mid-swing.
 * Follows the site theme, except over the home hero (always dark), where it takes the `dark` class.
 */
export default function Header() {
    const pathname = usePathname();
    const isHome = pathname === "/";
    const railPage = LEFT_RAIL_PAGES.includes(pathname ?? "");
    const getSpeed = useScrollSpeed();
    const alwaysLeft = ALWAYS_LEFT_PAGES.some(p => pathname === p || pathname?.startsWith(p.endsWith("/") ? p : `${p}/`));
    const scrollMode = useNavMode(railPage, isHome);
    const { mode, k } = useSequencedMode(alwaysLeft ? "left" : scrollMode, getSpeed);
    const [navRef, navWidth] = useWidth<HTMLElement>();
    // An odd width would put half the bar (centering, rail placement) on a half pixel.
    const evenWidth = navWidth === null ? undefined : navWidth + (navWidth % 2);
    const { layout, fading } = useLayout(mode);
    // The home hero is always dark; everywhere else the bar follows the light/dark theme.
    // This site has no always-dark hero: the bar follows the theme everywhere.
    const onDarkHero = false;
    const isActive = (l: (typeof links)[number]) => (l.exact ? pathname === l.href : pathname?.startsWith(l.href));

    // The pivot follows the last rail side, so it only changes while the bar is flat.
    const [side, setSide] = useState<"left" | "right">("left");
    if (mode !== "top" && mode !== side) setSide(mode);

    const rail = mode !== "top";
    const flip = mode === "right";
    /* Step timing, scaled by scroll speed (k). Into a rail: slide → swing. Back to the top: swing → slide. */
    const swingMs = Math.round(SWING_MS * k);
    const slideMs = Math.round(SLIDE_MS * k);
    const swingDelay = rail ? Math.round((SLIDE_MS - 50) * k) : 0;
    const slideDelay = rail ? 0 : Math.round((SWING_MS - 70) * k);
    const ready = navWidth !== null;
    const transition = ready ? `${slide(slideMs, slideDelay)}, ${swing(swingMs, swingDelay)}` : "none";
    /*
     * The right rail's links flip 180° with no animation of their own: a 0s
     * transition delayed to mid-swing, so they switch while the bar is diagonal.
     */
    const flipStyle = { transition: ready ? `rotate 0s linear ${swingDelay + Math.round(swingMs / 2)}ms` : "none" };
    // Icons stay upright: their wrapper undoes the swing.
    const upright = rail ? "dock:rotate-90" : "";
    const uprightStyle = { transition: ready ? `rotate ${swingMs}ms ${EASE} ${swingDelay}ms` : "none" };

    /* Rail layout (dock only): icons at the bar's start; indicator on the outer edge. */
    const swapFade = `transition-opacity duration-150 ${fading ? "dock:opacity-0" : ""}`;
    // Rails: icons move to the bar's start so they end up at the bottom.
    const groupOrder = layout !== "top" ? "dock:-order-2" : "";
    const dividerOrder = layout !== "top" ? "dock:-order-1" : "";
    // Links' top edge faces outward on both rails (left: bar turned -90°; right: link group also flipped 180°).
    const edge = layout !== "top" ? "bottom-0 dock:top-0 dock:bottom-auto" : "bottom-0";

    return (
        <div className="fixed inset-0 z-50 pointer-events-none animate-[nav-enter_0.8s_cubic-bezier(0.16,1,0.3,1)_0.15s_both] motion-reduce:animate-none">
            {/* First load: the menu slides in from the left (screen space, so it works for the rail and the bar). */}
            <header
                className={`fixed z-50 pointer-events-auto left-[round(50%,1px)] top-3 sm:top-4 -translate-x-1/2 ${side === "right" ? "origin-bottom-right" : "origin-top-left"} motion-reduce:transition-none! ${PLACE[mode]}`}
                style={{ transition, "--nav-w": `${evenWidth ?? 420}px` } as React.CSSProperties}
            >
                <nav
                    ref={navRef}
                    aria-label="Main"
                    style={evenWidth ? { minWidth: evenWidth } : undefined}
                    className={`${onDarkHero ? "dark" : ""} relative h-12 flex items-stretch whitespace-nowrap bg-card/95 text-foreground border border-border backdrop-blur-xl shadow-lg shadow-black/10 dark:shadow-black/30 dock:bg-transparent dock:border-transparent dock:backdrop-blur-none dock:shadow-none transition-colors duration-300 font-mono`}
                >
                    {/*
                     * Bar: boxed, with corner brackets. Dock rail: no box; one hairline through the labels' centre,
                     * drawn as segments in the gaps (SEG) plus a screen-height run off each end, so nothing masks the page.
                     */}
                    <span className="contents dock:hidden">
                        <Brackets size={8} inset={-1} />
                    </span>
                    <span aria-hidden className="hidden dock:block absolute right-full mr-1 top-1/2 w-[100vh] h-px bg-border" />
                    <span aria-hidden className="hidden dock:block absolute left-full ml-1 top-1/2 w-[100vh] h-px bg-border" />

                    {/* Menu links: on the right rail only this group is flipped 180° (instantly, mid-swing), so it reads top → bottom */}
                    <div
                        className={`flex items-stretch motion-reduce:transition-none! ${flip ? "dock:rotate-180" : ""}`}
                        style={flipStyle}
                    >
                        {links.map((link, i) => {
                            const active = isActive(link);
                            return (
                                <Fragment key={link.href}>
                                {i > 0 && !link.dockHidden && <span aria-hidden className={SEG} />}
                                <Link
                                    href={link.href}
                                    aria-current={active ? "page" : undefined}
                                    className={`group relative inline-flex items-center gap-1.5 px-2.5 sm:px-4 dock:px-2 ${link.dockHidden ? "dock:hidden" : ""} text-[11px] font-bold uppercase tracking-widest transition-colors duration-200 ${active ? "text-foreground bg-muted/60 dock:bg-transparent" : "text-muted-foreground hover:text-foreground hover:bg-muted/30 dock:hover:bg-transparent"}`}
                                >
                                    <span className={`hidden sm:inline text-[9px] tabular-nums ${active ? "text-primary" : "text-muted-foreground/50"}`}>{index(i)}</span>
                                    {link.label}
                                    {/* bottom edge on the bar; top edge (= the rail's left edge) in rail layout */}
                                    <span
                                        aria-hidden
                                        className={`dock:hidden absolute inset-x-2 ${edge} h-0.5 origin-left transition-[scale,opacity] duration-300 ${fading ? "dock:opacity-0" : ""} ${active ? "bg-primary scale-x-100" : "bg-muted-foreground/50 scale-x-0 group-hover:scale-x-100"}`}
                                    />
                                </Link>
                                </Fragment>
                            );
                        })}
                    </div>

                    <span className={`w-px my-3 bg-border dock:w-5 dock:h-px dock:my-0 dock:self-center ${dividerOrder} ${swapFade}`} aria-hidden />

                    <div className={`flex items-center gap-0.5 px-1.5 dock:gap-0 dock:px-0 ${groupOrder} ${swapFade}`}>
                        <span className={`flex motion-reduce:transition-none! ${upright}`} style={uprightStyle}>
                            <ThemeToggle className="w-8 h-8 text-muted-foreground hover:text-foreground hover:bg-muted/50 dock:hover:bg-transparent" />
                        </span>
                        <span aria-hidden className={SEG_SM} />
                        <span className={`flex motion-reduce:transition-none! ${upright}`} style={uprightStyle}>
                            <a
                                href={GITHUB_URL}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center justify-center w-8 h-8 text-muted-foreground hover:text-foreground hover:bg-muted/50 dock:hover:bg-transparent transition-colors"
                                title="GitHub"
                                aria-label="GitHub repository"
                            >
                                <GithubIcon width={15} height={15} />
                            </a>
                        </span>
                        <span aria-hidden className={SEG_SM} />
                        <span className={`flex motion-reduce:transition-none! ${upright}`} style={uprightStyle}>
                            <a
                                href={NPM_URL}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center justify-center w-8 h-8 text-[#CB3837] hover:bg-muted/50 dock:hover:bg-transparent transition-colors"
                                title="npm"
                                aria-label="npm package"
                            >
                                <NpmIcon width={20} height={20} />
                            </a>
                        </span>
                    </div>
                </nav>
            </header>
        </div>
    );
}
