"use client";

import { Fragment } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Indices carry on from the main rail (01 skill, 02 explore, 03 doc, 04 registry). */
const LINKS = [
    { label: "Submit", href: "/submit", index: "05" },
    { label: "Policy", href: "/policy", index: "06" },
];

/**
 * The right-hand rail in the top-right corner, styled like the main nav's left rail: the
 * labels on a hairline that runs on down the right edge, reading top → bottom. Wide,
 * tall screens only (`dock`);
 * below that, Submit is in the top bar and Policy in the footer.
 */
export default function RightDock() {
    const pathname = usePathname();
    return (
        <div className="hidden dock:block fixed z-40 right-6 top-6 w-12 pointer-events-none animate-[dock-enter-right_0.8s_cubic-bezier(0.16,1,0.3,1)_0.25s_both] motion-reduce:animate-none">
            {/* turned 90° about its top-left corner from x = 48px, so it hangs down inside this 48px column */}
            <nav aria-label="Secondary" className="absolute left-12 top-0 origin-top-left rotate-90 flex items-center h-12 whitespace-nowrap font-mono pointer-events-auto">
                {/* the hairline runs off both ends, as on the left rail */}
                <span aria-hidden className="absolute right-full mr-1 top-1/2 w-[100vh] h-px bg-border" />
                <span aria-hidden className="absolute left-full ml-1 top-1/2 w-[100vh] h-px bg-border" />
                {LINKS.map((l, i) => {
                    const active = pathname === l.href || pathname?.startsWith(`${l.href}/`);
                    return (
                        <Fragment key={l.href}>
                            {i > 0 && <span aria-hidden className="self-center w-5 h-px bg-border" />}
                            <Link
                                href={l.href}
                                aria-current={active ? "page" : undefined}
                                className={`group inline-flex items-center gap-1.5 h-full px-2 text-[11px] font-bold uppercase tracking-widest transition-colors duration-200 ${active ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                            >
                                <span className={`text-[9px] tabular-nums ${active ? "text-primary" : "text-muted-foreground/50"}`}>{l.index}</span>
                                {l.label}
                            </Link>
                        </Fragment>
                    );
                })}
            </nav>
        </div>
    );
}
