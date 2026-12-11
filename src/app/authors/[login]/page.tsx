import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Brackets } from "@/components/Brackets";
import { CopyCommand } from "@/components/CopyCommand";
import { CLI, SETUP_CMD } from "@/lib/install";
import { ContentRulers } from "@/components/home/ContentRulers";
import { SkillColumn } from "@/components/skills/SkillMarquee";
import { authorPath, avatarUrl, getAuthor, getAuthorWebsite, getAuthors, getCredit, websiteLabel } from "@/lib/authors";
import { SITE_URL } from "@/lib/site";
import { SKILL_CATEGORIES, SKILLS_REPO, skillPath, type Skill, type SkillCategory } from "@/lib/skills";

export const dynamicParams = false;

export async function generateStaticParams() {
    const authors = await getAuthors();
    // Static export needs at least one param; the placeholder 404s via notFound().
    return authors.length ? authors.map(a => ({ login: a.login.toLowerCase() })) : [{ login: "_" }];
}

type Props = { params: Promise<{ login: string }> };

const pad = (n: number, w = 3) => String(n).padStart(w, "0");
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** Spans for the hatched cell that closes a short last row (2 columns at md, 3 at lg). */
const FILL_MD = ["md:hidden", "md:flex md:col-span-1"];
const FILL_LG = ["lg:hidden", "lg:flex lg:col-span-1", "lg:flex lg:col-span-2"];
const LABEL = "font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const author = await getAuthor((await params).login);
    if (!author) return { title: "Author not found", robots: { index: false } };
    const n = author.skills.length;
    const title = `@${author.login}: ${plural(n, "agent skill")}`;
    const description = `Agent skills by @${author.login} in the catalog: ${author.skills
        .slice(0, 6)
        .map(s => s.name)
        .join(", ")}${n > 6 ? " and more" : ""}.`;
    return { title, description, alternates: { canonical: authorPath(author.login) }, openGraph: { url: authorPath(author.login), title, description } };
}

/** An author's page, drawn as a spec sheet: who they are, what they wrote, and one command for all of it. */
export default async function AuthorPage({ params }: Props) {
    const author = await getAuthor((await params).login);
    if (!author) notFound();
    const { login, skills, verified } = author;
    const url = `${SITE_URL}${authorPath(login)}`;
    const rank = (await getAuthors()).findIndex(a => a.login === login) + 1;
    const credits = new Map(await Promise.all(skills.map(async s => [s.id, await getCredit(s)] as const)));
    const website = await getAuthorWebsite(login);

    // Grouped in catalog category order; empty categories are left out.
    const groups = SKILL_CATEGORIES.map(c => [c, skills.filter(s => s.category === c)] as [SkillCategory, Skill[]]).filter(([, list]) => list.length);
    const files = skills.reduce((n, s) => n + s.files.length, 0);
    const invocable = skills.filter(s => s.invocable).length;
    const command = `${CLI.npm} add skill ${SKILLS_REPO} --skill ${skills.map(s => s.id).join(" ")}`;
    const allVerified = verified === skills.length;

    const jsonLd = {
        "@context": "https://schema.org",
        "@type": "ProfilePage",
        url,
        mainEntity: { "@type": "Person", name: login, alternateName: `@${login}`, sameAs: [`https://github.com/${login}`, ...(website ? [website] : [])] },
        hasPart: skills.map(s => ({ "@type": "TechArticle", name: s.id, url: `${SITE_URL}${skillPath(s.id)}` })),
    };

    return (
        <main className="flex-1 relative">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
            {/* the author's skills drifting down the page's right edge (wide screens only) */}
            <SkillColumn
                skills={skills.map(({ name, id, category, invocable }) => ({ name, id, category, invocable }))}
                reverse
                size="3xl"
                className="hidden 2xl:block right-0"
            />
            <article className="relative container mx-auto max-w-5xl px-4 sm:px-6 py-12 sm:py-16">
                <ContentRulers />
                <nav aria-label="Breadcrumb" className="mb-8 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                    <ol className="flex flex-wrap items-center gap-2">
                        <li>
                            <Link href="/" className="hover:text-foreground transition-colors">skills</Link>
                        </li>
                        <li aria-hidden>/</li>
                        <li>
                            <Link href="/authors" className="hover:text-foreground transition-colors">authors</Link>
                        </li>
                        <li aria-hidden>/</li>
                        <li aria-current="page" className="text-foreground normal-case tracking-normal">@{login}</li>
                    </ol>
                </nav>

                <header className="relative border border-border bg-background/70 backdrop-blur-sm">
                    <Brackets size={10} inset={-1} />

                    {/* drawing title strip */}
                    <div className="flex items-stretch h-9 border-b border-dashed border-border font-mono text-[10px] uppercase tracking-widest text-muted-foreground overflow-x-auto [scrollbar-width:none]">
                        {[
                            ["dwg", `aut-${pad(rank)}`],
                            ["title", "author profile"],
                            ["sheet", "01 / 01"],
                        ].map(([k, v], i) => (
                            <span key={k} className={`flex items-center gap-2 shrink-0 px-4 ${i ? "border-l border-dashed border-border" : ""}`}>
                                <span className="text-muted-foreground/60">{k}</span>
                                <span className="text-foreground">{v}</span>
                            </span>
                        ))}
                        <span className="ml-auto flex items-center gap-2 shrink-0 px-4" title={allVerified ? "Every skill is verified" : `${skills.length - verified} unverified`}>
                            <span className={`w-1.5 h-1.5 ${allVerified ? "bg-primary" : "bg-warning"}`} />
                            {allVerified ? "verified" : "partly verified"}
                        </span>
                    </div>

                    {/* profile */}
                    <div className="grid grid-cols-1 sm:grid-cols-[auto_minmax(0,1fr)] gap-6 sm:gap-8 p-6 sm:p-8">
                        <span className="relative self-start w-28 h-28 sm:w-40 sm:h-40">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={avatarUrl(login, 320)} alt={`@${login} on GitHub`} width={160} height={160} className="w-full h-full border border-border object-cover" />
                            <Brackets size={8} inset={-6} />
                            <span className="absolute -bottom-6 left-0 font-mono text-[9px] uppercase tracking-widest text-muted-foreground/60">fig. 1 · avatar</span>
                        </span>

                        <div className="flex flex-col gap-4 min-w-0 pt-4 sm:pt-0">
                            <span className={LABEL}>
                                <span className="text-primary">{"//"}</span> author <span className="text-muted-foreground/50">· profile</span>
                            </span>
                            <h1 className="text-4xl sm:text-5xl md:text-6xl font-display font-normal uppercase leading-[1.05] text-foreground break-all">@{login}</h1>
                            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-xl">
                                {plural(skills.length, "skill")} in the catalog across {plural(groups.length, "category", "categories")}
                                {invocable ? `, ${invocable} of them usable as slash commands` : ""}.
                            </p>
                            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-xs text-muted-foreground">
                                <a href={`https://github.com/${login}`} target="_blank" rel="noopener noreferrer" className="group inline-flex items-center gap-2 hover:text-foreground transition-colors">
                                    <span className="w-6 h-px bg-current" />
                                    github.com/{login} ↗
                                </a>
                                {website && (
                                    <a href={website} target="_blank" rel="noopener noreferrer nofollow ugc" className="hover:text-foreground transition-colors break-all">
                                        {websiteLabel(website)} ↗
                                    </a>
                                )}
                                <Link href="/authors" className="hover:text-foreground transition-colors">
                                    all authors →
                                </Link>
                            </div>
                        </div>
                    </div>

                    {/* readouts as a drawing title block */}
                    <dl className="grid grid-cols-2 md:grid-cols-4 border-t border-border font-mono">
                        {[
                            ["skills", skills.length, "credited to this author"],
                            ["verified", verified, allVerified ? "all of them" : `${skills.length - verified} unverified`],
                            ["categories", groups.length, groups.map(([c]) => c).join(" · ")],
                            ["files", files, "md · scripts · templates"],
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

                <section className="flex flex-col gap-2 pt-10" aria-labelledby="install">
                    <h2 id="install" className={LABEL}>
                        Install {skills.length === 1 ? "it" : `all ${skills.length}`}
                    </h2>
                    <CopyCommand setup={SETUP_CMD.npm} command={command} tag={plural(skills.length, "skill")} />
                </section>

                {/* category index: one segment per category, sized by its share */}
                {groups.length > 1 && (
                    <nav aria-label="Categories" className="pt-10">
                        <h2 className={`mb-3 ${LABEL}`}>By category</h2>
                        <ol className="flex flex-wrap gap-px bg-border border border-border">
                            {groups.map(([c, list]) => (
                                <li key={c} style={{ flexGrow: list.length, flexBasis: 0 }} className="min-w-[8.5rem] bg-background">
                                    <a href={`#${c}`} className="group flex flex-col gap-2 p-3 h-full hover:bg-muted/25 transition-colors">
                                        <span className="h-1 bg-muted-foreground/30 group-hover:bg-primary transition-colors" />
                                        <span className="flex items-baseline justify-between gap-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground group-hover:text-foreground">
                                            <span className="truncate">{c}</span>
                                            <span className="tabular-nums text-muted-foreground/60">{pad(list.length, 2)}</span>
                                        </span>
                                    </a>
                                </li>
                            ))}
                        </ol>
                    </nav>
                )}

                <div className="flex flex-col gap-10 pt-10">
                    {groups.map(([c, list]) => (
                        <section key={c} id={c} aria-labelledby={`${c}-h`} className="scroll-mt-24">
                            <h2 id={`${c}-h`} className={`flex items-center gap-3 mb-3 ${LABEL}`}>
                                <span className="text-primary">{"//"}</span>
                                {c}
                                <span className="flex-1 h-px bg-border" />
                                <span className="tabular-nums text-muted-foreground/60">{pad(list.length, 2)}</span>
                            </h2>
                            <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-border border border-border">
                                {list.map(s => {
                                    const credit = credits.get(s.id);
                                    return (
                                        <li key={s.id} className="group relative flex flex-col bg-background hover:bg-muted/25 transition-colors">
                                            <span aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-primary scale-y-0 group-hover:scale-y-100 origin-top transition-transform" />
                                            <Link href={skillPath(s.id)} className="flex flex-col gap-3 flex-1 p-5">
                                                <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                                                    <span className="tabular-nums text-muted-foreground/60">{pad(skills.indexOf(s) + 1)}</span>
                                                    {s.invocable && <span className="px-1.5 border border-border normal-case tracking-normal">/{s.name}</span>}
                                                    {credit && !credit.verified && (
                                                        <span className="ml-auto px-1.5 border border-border" title="Credited to the source repo's owner, not yet confirmed">
                                                            unverified
                                                        </span>
                                                    )}
                                                </span>
                                                <span className="flex flex-col gap-1">
                                                    <span className="font-mono text-base font-bold text-foreground break-words">{s.name}</span>
                                                    {s.role && <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground/70">{s.role}</span>}
                                                </span>
                                                <span className="text-[13px] leading-relaxed text-muted-foreground line-clamp-3">{s.description}</span>
                                            </Link>
                                            <div className="flex items-center gap-3 px-5 h-10 border-t border-dashed border-border font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                                                <span className="tabular-nums">{plural(s.files.length, "file")}</span>
                                                <Link href={skillPath(s.id)} className="ml-auto hover:text-foreground transition-colors" aria-label={`${s.name} skill details`}>
                                                    details →
                                                </Link>
                                                <a href={s.url} target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors" aria-label={`${s.name} source on GitHub`}>
                                                    source ↗
                                                </a>
                                            </div>
                                        </li>
                                    );
                                })}
                                <li
                                    aria-hidden
                                    className={`hidden items-end justify-end p-5 bg-background bg-[repeating-linear-gradient(135deg,transparent_0_6px,hsl(var(--border))_6px_7px)] font-mono text-[10px] uppercase tracking-widest text-muted-foreground/60 ${FILL_MD[list.length % 2]} ${FILL_LG[(3 - (list.length % 3)) % 3]}`}
                                >
                                    end · {c}
                                </li>
                            </ul>
                        </section>
                    ))}
                </div>

                <p className="mt-12 pt-6 border-t border-border text-xs text-muted-foreground leading-relaxed">
                    Skills land here when the submission bot publishes them.{" "}
                    <Link href="/submit" className="text-foreground underline underline-offset-4">
                        Submit one
                    </Link>{" "}
                    and it&apos;s credited to you.
                </p>
            </article>
        </main>
    );
}
