import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Brackets } from "@/components/Brackets";
import { authorPath, avatarUrl, getAuthor, getAuthors } from "@/lib/authors";
import { SITE_URL } from "@/lib/site";
import { skillPath } from "@/lib/skills";

export const dynamicParams = false;

export async function generateStaticParams() {
    const authors = await getAuthors();
    // Static export needs at least one param; the placeholder 404s via notFound().
    return authors.length ? authors.map(a => ({ login: a.login.toLowerCase() })) : [{ login: "_" }];
}

type Props = { params: Promise<{ login: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const author = await getAuthor((await params).login);
    if (!author) return { title: "Author not found", robots: { index: false } };
    const n = author.skills.length;
    const title = `@${author.login}: ${n} agent skill${n === 1 ? "" : "s"}`;
    const description = `Agent skills by @${author.login} in the catalog: ${author.skills
        .slice(0, 6)
        .map(s => s.name)
        .join(", ")}${n > 6 ? " and more" : ""}.`;
    return { title, description, alternates: { canonical: authorPath(author.login) }, openGraph: { url: authorPath(author.login), title, description } };
}

/** An author's page: who they are on GitHub and every skill credited to them. */
export default async function AuthorPage({ params }: Props) {
    const author = await getAuthor((await params).login);
    if (!author) notFound();
    const { login, skills, verified } = author;
    const url = `${SITE_URL}${authorPath(login)}`;

    const jsonLd = {
        "@context": "https://schema.org",
        "@type": "ProfilePage",
        url,
        mainEntity: { "@type": "Person", name: login, alternateName: `@${login}`, sameAs: [`https://github.com/${login}`] },
    };

    return (
        <main className="flex-1 relative">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
            <article className="container mx-auto max-w-3xl px-4 sm:px-6 py-12 sm:py-16">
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

                <header className="flex items-center gap-6 pb-8 border-b border-border">
                    <span className="relative shrink-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={avatarUrl(login, 192)} alt="" width={96} height={96} className="w-20 h-20 sm:w-24 sm:h-24 border border-border" />
                        <Brackets size={6} inset={-4} />
                    </span>
                    <div className="flex flex-col gap-3 min-w-0">
                        <h1 className="text-4xl sm:text-5xl font-display font-normal leading-[1.05] text-foreground break-all">@{login}</h1>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                            <span className="tabular-nums">
                                {skills.length} skill{skills.length === 1 ? "" : "s"}
                            </span>
                            <span className="tabular-nums">{verified === skills.length ? "all verified" : `${verified} verified`}</span>
                            <a href={`https://github.com/${login}`} target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors">
                                github ↗
                            </a>
                        </div>
                    </div>
                </header>

                <section className="py-8" aria-labelledby="skills">
                    <h2 id="skills" className="mb-4 font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Skills</h2>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-border border border-border">
                        {skills.map(s => (
                            <li key={s.name} className="bg-background">
                                <Link href={skillPath(s.name)} className="flex flex-col gap-1 p-4 h-full hover:bg-muted/25 transition-colors">
                                    <span className="flex items-baseline justify-between gap-3">
                                        <span className="font-mono text-sm font-bold text-foreground">{s.name}</span>
                                        <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground/60">{s.category}</span>
                                    </span>
                                    <span className="text-xs text-muted-foreground line-clamp-2">{s.description}</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>

                <p className="pt-6 border-t border-border text-xs text-muted-foreground leading-relaxed">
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
