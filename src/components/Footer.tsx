"use client";

import { useState } from "react";
import Link from "next/link";
import { Brackets } from "./Brackets";
import { GithubIcon } from "./icons/github";
import registryPkg from "@pphatdev/registry/package.json";
import { BrandWordmark } from "./BrandMark";
import { SideRulers } from "./home/SideRulers";

const VERSION = registryPkg.version;
const INIT_CMD = "npx pphat add skill pphatdev/skills";

type FooterLink = { label: string; href: string; external?: boolean; note?: string };

const COLUMNS: { title: string; links: FooterLink[] }[] = [
    {
        title: "site",
        links: [
            { label: "Catalog", href: "/#catalog" },
            { label: "Agents", href: "/#targets" },
            { label: "Skills docs", href: "https://registry.pphat.me/docs/skills/overview", external: true, note: "registry.pphat.me" },
            { label: "Icon registry", href: "https://registry.pphat.me/icons", external: true, note: "registry.pphat.me" },
        ],
    },
    {
        title: "source",
        links: [
            { label: "npm package", href: "https://www.npmjs.com/package/@pphatdev/registry", external: true, note: "@pphatdev/registry" },
            { label: "Registry CLI", href: "https://github.com/pphatdev/registry", external: true, note: "pphatdev/registry" },
            { label: "Skills", href: "https://github.com/pphatdev/skills", external: true, note: "pphatdev/skills" },
            { label: "This site", href: "https://github.com/pphatdev/skills.pphat.me", external: true, note: "pphatdev/skills.pphat.me" },
        ],
    },
];

const Arrow = ({ external }: { external?: boolean }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-px">
        {external ? (
            <>
                <path d="M7 17 17 7" />
                <path d="M7 7h10v10" />
            </>
        ) : (
            <>
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
            </>
        )}
    </svg>
);

/**
 * Site footer in the home page's tech style: a closing command row, a hairline
 * grid of link columns and the author card, then a status strip over a large
 * outlined wordmark.
 */
export default function Footer() {
    const [copied, setCopied] = useState(false);

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(INIT_CMD);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            /* clipboard unavailable */
        }
    };

    return (
        <footer id="footer" className="relative w-full mt-12 border-t border-border/60 overflow-hidden">
            <SideRulers edges="top" scroll />
            <div className="container mx-auto max-w-6xl px-4 sm:px-6 pt-14 md:pt-20">
                {/* ---------- closing command ---------- */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
                    <div className="flex flex-col gap-3 max-w-xl">
                        <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-muted-foreground">
                            <span className="text-primary">{"//"}</span> eof
                        </span>
                        <p className="text-3xl sm:text-4xl font-display font-normal uppercase leading-[1.1] text-foreground">Add every skill with one command.</p>
                        <div className="flex items-center gap-2 h-10 max-w-sm border border-border bg-code pl-3 pr-1 font-mono text-xs text-code-foreground">
                            <span className="text-code-muted select-none">$</span>
                            <code className="flex-1 truncate select-all">{INIT_CMD}</code>
                            <button
                                onClick={copy}
                                className="flex items-center justify-center w-8 h-8 text-code-muted hover:text-code-foreground transition-colors cursor-pointer"
                                title="Copy command"
                                aria-label={`Copy: ${INIT_CMD}`}
                            >
                                {copied ? (
                                    <span className="text-[9px] font-bold">OK</span>
                                ) : (
                                    <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                                        <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                                    </svg>
                                )}
                            </button>
                        </div>
                    </div>

                    <div className="flex gap-2 font-mono text-xs">
                        <a href="https://registry.pphat.me/docs/skills/overview" className="group inline-flex items-center gap-2 h-10 px-4 bg-foreground text-background font-bold hover:bg-foreground/90 transition-colors">
                            Read the docs
                            <Arrow />
                        </a>
                        <a
                            href="https://github.com/pphatdev/skills"
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 h-10 px-4 border border-border text-foreground hover:bg-muted/50 transition-colors"
                        >
                            <GithubIcon width={14} height={14} />
                            GitHub
                        </a>
                    </div>
                </div>

                {/* ---------- link grid ---------- */}
                <div className="relative">
                    <Brackets size={12} inset={-1} />
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1.2fr)] gap-px bg-border border border-border">
                        {COLUMNS.map((col, ci) => (
                            <nav key={col.title} aria-label={col.title} className="flex flex-col bg-background">
                                <div className="flex items-center gap-2 px-5 h-10 border-b border-dashed border-border font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                                    <span className="text-muted-foreground/50 tabular-nums">[{String(ci + 1).padStart(2, "0")}]</span>
                                    {col.title}
                                </div>
                                <ul className="flex flex-col py-2">
                                    {col.links.map(l => {
                                        const inner = (
                                            <>
                                                <span className="font-semibold text-foreground/85 group-hover:text-foreground transition-colors">{l.label}</span>
                                                {l.note && <span className="hidden xl:inline font-mono text-[10px] text-muted-foreground/70 truncate">{l.note}</span>}
                                                <span className="ml-auto text-muted-foreground group-hover:text-foreground transition-colors">
                                                    <Arrow external={l.external} />
                                                </span>
                                            </>
                                        );
                                        const cls = "group flex items-center gap-3 px-5 h-9 text-sm hover:bg-muted/40 transition-colors";
                                        return (
                                            <li key={l.href}>
                                                {l.external ? (
                                                    <a href={l.href} target="_blank" rel="noreferrer" className={cls}>
                                                        {inner}
                                                    </a>
                                                ) : (
                                                    <Link href={l.href} className={cls}>
                                                        {inner}
                                                    </Link>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ul>
                            </nav>
                        ))}

                        {/* author */}
                        <div className="flex flex-col bg-background sm:col-span-2 lg:col-span-1">
                            <div className="flex items-center gap-2 px-5 h-10 border-b border-dashed border-border font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                                <span className="text-muted-foreground/50 tabular-nums">[03]</span>
                                created by
                            </div>
                            <a href="https://pphat.me" target="_blank" rel="author noreferrer" className="group flex items-center gap-4 p-5 flex-1 hover:bg-muted/40 transition-colors">
                                <span className="relative shrink-0">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                        src="https://pphat.me/assets/avatars/kampot-2.webp"
                                        alt="Sophat LEAT (PPhat)"
                                        className="w-14 h-14 object-cover grayscale opacity-80 group-hover:grayscale-0 group-hover:opacity-100 transition-all duration-500"
                                    />
                                    <Brackets size={6} inset={-4} />
                                </span>
                                <span className="flex flex-col gap-1 min-w-0">
                                    <span className="text-base font-bold text-foreground leading-none">
                                        <span className="sr-only">Sophat LEAT (</span>PPhat<span className="sr-only">)</span>
                                    </span>
                                    <span className="text-xs text-muted-foreground">Senior Front End Developer</span>
                                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-muted-foreground group-hover:text-foreground transition-colors">
                                        pphat.me
                                        <Arrow external />
                                    </span>
                                </span>
                            </a>
                        </div>
                    </div>
                </div>

                {/* ---------- status strip ---------- */}
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 py-5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    <span className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 bg-primary" aria-hidden />
                        <span className="normal-case tracking-normal text-foreground">@pphatdev/registry</span>
                    </span>
                    <span>
                        rev <span className="text-foreground tabular-nums">v{VERSION}</span>
                    </span>
                    <span>
                        license <span className="text-foreground">MIT</span>
                    </span>
                    <span className="sm:ml-auto">
                        © <span className="tabular-nums">{new Date().getFullYear()}</span> PPhat
                    </span>
                </div>
            </div>

            {/* ---------- wordmark ---------- */}
            <div aria-hidden className="relative select-none pointer-events-none border-t border-border/60">
                {/* Same box as the footer content; the size is fitted so the wordmark fills the padded width. */}
                <div className="@container container mx-auto max-w-6xl px-4 sm:px-6">
                    <p className="text-center leading-[0.8] text-muted text-[19.3cqw] translate-y-[2%]">
                        <BrandWordmark body="fill-current" accent="fill-primary/25" period="text-primary/25" textClassName="tracking-[-0.05em]" />
                    </p>
                </div>
            </div>
        </footer>
    );
}
