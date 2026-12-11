import type { Metadata } from "next";
import Link from "next/link";
import { Brackets } from "@/components/Brackets";
import { VerifiedBadge } from "@/components/icons/verified";
import { ContentRulers } from "@/components/home/ContentRulers";
import { SkillColumn } from "@/components/skills/SkillMarquee";
import { authorPath, avatarUrl, getAuthors } from "@/lib/authors";
import { SITE_URL } from "@/lib/site";
import { SKILL_CATEGORIES } from "@/lib/skills";

export const metadata: Metadata = {
    title: "Authors",
    description: "The people who wrote the agent skills in the catalog, each with a page of their skills.",
    alternates: { canonical: "/authors" },
};

const pad = (n: number, w = 3) => String(n).padStart(w, "0");
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const LABEL = "font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground";
const COLS = "grid grid-cols-[2.5rem_minmax(0,1fr)_auto] md:grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,14rem)_5rem_6rem] items-center gap-x-4";

/** Everyone credited with a skill, as a ranked index sheet: most skills first. */
export default async function AuthorsPage() {
    const authors = await getAuthors();
    const skills = authors.flatMap(a => a.skills);
    const verified = authors.reduce((n, a) => n + a.verified, 0);
    const categories = new Set(skills.map(s => s.category)).size;
    const top = authors[0]?.skills.length ?? 0;

    const jsonLd = {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        url: `${SITE_URL}/authors`,
        name: "Authors",
        mainEntity: {
            "@type": "ItemList",
            itemListElement: authors.map((a, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE_URL}${authorPath(a.login)}`, name: `@${a.login}` })),
        },
    };

    return (
        <main className="flex-1 relative">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
            {/* every skill drifting down the page's right edge (wide screens only) */}
            <SkillColumn skills={skills.map(({ name, id, category, invocable }) => ({ name, id, category, invocable }))} reverse size="3xl" className="hidden 2xl:block right-0" />
            <section className="relative container mx-auto max-w-5xl px-4 sm:px-6 py-12 sm:py-16">
                <ContentRulers />
                <nav aria-label="Breadcrumb" className="mb-8 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                    <ol className="flex flex-wrap items-center gap-2">
                        <li>
                            <Link href="/" className="hover:text-foreground transition-colors">skills</Link>
                        </li>
                        <li aria-hidden>/</li>
                        <li aria-current="page" className="text-foreground">authors</li>
                    </ol>
                </nav>

                <header className="relative border border-border bg-background/70 backdrop-blur-sm">
                    <Brackets size={10} inset={-1} />

                    {/* drawing title strip */}
                    <div className="flex items-stretch h-9 border-b border-dashed border-border font-mono text-[10px] uppercase tracking-widest text-muted-foreground overflow-x-auto [scrollbar-width:none]">
                        {[
                            ["dwg", "aut-000"],
                            ["title", "author index"],
                            ["sheet", "01 / 01"],
                        ].map(([k, v], i) => (
                            <span key={k} className={`flex items-center gap-2 shrink-0 px-4 ${i ? "border-l border-dashed border-border" : ""}`}>
                                <span className="text-muted-foreground/60">{k}</span>
                                <span className="text-foreground">{v}</span>
                            </span>
                        ))}
                        <span className="ml-auto flex items-center gap-2 shrink-0 px-4">
                            <span className="w-1.5 h-1.5 bg-primary" />
                            {plural(authors.length, "author")}
                        </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_auto] gap-6 md:gap-10 items-end p-6 sm:p-8">
                        <div className="flex flex-col gap-4 min-w-0">
                            <span className={LABEL}>
                                <span className="text-primary">{"//"}</span> authors <span className="text-muted-foreground/50">· index</span>
                            </span>
                            <h1 className="text-4xl sm:text-5xl md:text-6xl font-display font-normal uppercase leading-[1.05] text-foreground">Authors</h1>
                            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-xl">
                                The people behind the catalog. Every skill is credited to whoever wrote it: submit one and you get a page here.
                            </p>
                        </div>
                        {/* a stack of the first faces, overlapping like a contact sheet */}
                        {authors.length > 0 && (
                            <ul aria-hidden className="flex -space-x-3">
                                {authors.slice(0, 6).map(a => (
                                    <li key={a.login} className="relative w-12 h-12 border border-border bg-background">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img src={avatarUrl(a.login, 96)} alt="" width={48} height={48} loading="lazy" className="w-full h-full object-cover grayscale" />
                                    </li>
                                ))}
                                {authors.length > 6 && (
                                    <li className="flex items-center justify-center w-12 h-12 border border-border bg-muted font-mono text-[10px] tabular-nums text-muted-foreground">+{authors.length - 6}</li>
                                )}
                            </ul>
                        )}
                    </div>

                    {/* readouts as a drawing title block */}
                    <dl className="grid grid-cols-2 md:grid-cols-4 border-t border-border font-mono">
                        {[
                            ["authors", authors.length, "credited at least once"],
                            ["skills", skills.length, "across every author"],
                            ["verified", verified, skills.length ? `${Math.round((verified / skills.length) * 100)}% of skills` : "none yet"],
                            ["categories", categories, `of ${SKILL_CATEGORIES.length}`],
                        ].map(([k, v, note], i) => (
                            <div key={k} className={`flex flex-col gap-0.5 px-4 sm:px-6 py-3 ${i % 2 ? "border-l border-border" : ""} ${i >= 2 ? "border-t md:border-t-0 border-border md:border-l" : ""}`}>
                                <dt className="flex items-center justify-between text-[9px] uppercase tracking-widest text-muted-foreground">
                                    {k}
                                    <span className="tabular-nums text-muted-foreground/50">{String.fromCharCode(65 + i)}</span>
                                </dt>
                                <dd className="text-3xl font-display tabular-nums text-foreground">{v || "--"}</dd>
                                <dd className="text-[10px] text-muted-foreground/70 truncate">{note}</dd>
                            </div>
                        ))}
                    </dl>
                </header>

                <section className="pt-10" aria-labelledby="index">
                    <h2 id="index" className={`flex items-center gap-3 mb-3 ${LABEL}`}>
                        <span className="text-primary">{"//"}</span>
                        index
                        <span className="flex-1 h-px bg-border" />
                        <span className="tabular-nums text-muted-foreground/60">{pad(authors.length, 2)}</span>
                    </h2>

                    {authors.length ? (
                        <div className="border border-border">
                            {/* column heads */}
                            <div className={`${COLS} h-9 px-4 border-b border-border bg-muted/30 font-mono text-[9px] uppercase tracking-widest text-muted-foreground/70`}>
                                <span>rank</span>
                                <span>author</span>
                                <span className="hidden md:block">share of catalog</span>
                                <span className="hidden md:block text-right">verified</span>
                                <span className="text-right">skills</span>
                            </div>
                            <ol>
                                {authors.map((a, i) => {
                                    const share = skills.length ? a.skills.length / skills.length : 0;
                                    const cats = SKILL_CATEGORIES.filter(c => a.skills.some(s => s.category === c));
                                    return (
                                        <li key={a.login} className="border-b border-border last:border-b-0">
                                            <Link href={authorPath(a.login)} className={`group relative ${COLS} px-4 py-3 hover:bg-muted/25 transition-colors`}>
                                                <span aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-primary scale-y-0 group-hover:scale-y-100 origin-top transition-transform" />
                                                <span className="font-mono text-[11px] tabular-nums text-muted-foreground/60 group-hover:text-primary transition-colors">{pad(i + 1)}</span>
                                                <span className="flex items-center gap-3 min-w-0">
                                                    <span className="relative shrink-0 w-10 h-10">
                                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                                        <img src={avatarUrl(a.login, 80)} alt="" width={40} height={40} loading="lazy" className="w-full h-full border border-border object-cover grayscale group-hover:grayscale-0 transition-[filter]" />
                                                    </span>
                                                    <span className="flex flex-col gap-0.5 min-w-0">
                                                        <span className="flex items-center gap-1.5 min-w-0 font-mono text-sm font-bold text-foreground">
                                                            <span className="truncate">@{a.login}</span>
                                                            {/* filled when every skill's credit is verified */}
                                                            <VerifiedBadge
                                                                verified={a.verified === a.skills.length}
                                                                label={`${a.verified === a.skills.length ? "Verified" : "Not fully verified"}: ${a.verified} of ${plural(a.skills.length, "skill")}`}
                                                            />
                                                        </span>
                                                        {cats.length > 3 ? (
                                                            // too long for the row: loop it sideways (two copies, track slides -50%), paused on hover
                                                            <span className="marquee-row relative overflow-hidden font-mono text-[10px] uppercase tracking-widest text-muted-foreground/70 [mask-image:linear-gradient(to_right,transparent,#000_6%,#000_94%,transparent)]">
                                                                <span className="marquee-track flex w-max animate-[marquee_linear_infinite] group-hover:[animation-play-state:paused]" style={{ animationDuration: `${cats.length * 4}s` }}>
                                                                    {[0, 1].map(k => (
                                                                        <span key={k} aria-hidden={k === 1 || undefined} className="shrink-0 pr-2 whitespace-nowrap">
                                                                            {cats.join(" · ")} ·
                                                                        </span>
                                                                    ))}
                                                                </span>
                                                            </span>
                                                        ) : (
                                                            <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground/70 truncate">{cats.join(" · ")}</span>
                                                        )}
                                                    </span>
                                                </span>
                                                {/* this author's share of every skill, with the verified part in emerald */}
                                                <span className="hidden md:flex items-center gap-3" title={`${Math.round(share * 100)}% of the catalog`}>
                                                    <span className="relative flex-1 h-1.5 bg-muted">
                                                        <span className="absolute inset-y-0 left-0 bg-muted-foreground/40" style={{ width: `${share * 100}%` }} />
                                                        <span className="absolute inset-y-0 left-0 bg-primary" style={{ width: `${skills.length ? (a.verified / skills.length) * 100 : 0}%` }} />
                                                    </span>
                                                    <span className="w-9 text-right font-mono text-[10px] tabular-nums text-muted-foreground">{Math.round(share * 100)}%</span>
                                                </span>
                                                <span className="hidden md:block text-right font-mono text-[11px] tabular-nums text-muted-foreground">
                                                    {a.verified === a.skills.length ? <span className="text-primary">✓ all</span> : `${a.verified} / ${a.skills.length}`}
                                                </span>
                                                <span className="flex items-baseline justify-end gap-2">
                                                    <span className="text-2xl font-display tabular-nums text-foreground">{a.skills.length}</span>
                                                    <span aria-hidden className="font-mono text-xs text-muted-foreground group-hover:text-foreground group-hover:translate-x-0.5 transition-all">→</span>
                                                </span>
                                            </Link>
                                        </li>
                                    );
                                })}
                            </ol>
                            <p className="flex items-center justify-between gap-4 px-4 h-9 border-t border-dashed border-border font-mono text-[9px] uppercase tracking-widest text-muted-foreground/60">
                                <span>ranked by skills, then login</span>
                                <span className="tabular-nums">top · {plural(top, "skill")}</span>
                            </p>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center gap-2 py-20 border border-border font-mono text-center">
                            <span className="text-[10px] uppercase tracking-widest text-muted-foreground">0 authors</span>
                            <span className="text-sm text-muted-foreground">The skill registry could not be reached at build time.</span>
                        </div>
                    )}
                </section>

                {/* call to action, in the dark install-box style */}
                <Link href="/submit" className="dark group relative flex flex-wrap items-center justify-between gap-4 mt-10 px-5 py-4 border border-code-border bg-code text-code-foreground font-mono">
                    <Brackets size={8} inset={-1} />
                    <span className="flex flex-col gap-1">
                        <span className="text-[10px] uppercase tracking-widest text-code-muted">
                            <span className="text-primary">{"//"}</span> your name here
                        </span>
                        <span className="text-sm">Submit a skill and it&apos;s credited to you.</span>
                    </span>
                    <span className="text-xs uppercase tracking-widest text-code-muted group-hover:text-code-foreground transition-colors">submit a skill →</span>
                </Link>
            </section>
        </main>
    );
}
