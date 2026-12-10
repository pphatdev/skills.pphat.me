import type { Metadata } from "next";
import Link from "next/link";
import { authorPath, avatarUrl, getAuthors } from "@/lib/authors";

export const metadata: Metadata = {
    title: "Authors",
    description: "The people who wrote the agent skills in the catalog, each with a page of their skills.",
    alternates: { canonical: "/authors" },
};

/** Everyone credited with a skill, most skills first. */
export default async function AuthorsPage() {
    const authors = await getAuthors();
    return (
        <main className="flex-1 relative">
            <section className="container mx-auto max-w-3xl px-4 sm:px-6 py-12 sm:py-16">
                <nav aria-label="Breadcrumb" className="mb-8 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                    <Link href="/" className="hover:text-foreground transition-colors">skills</Link> <span className="text-muted-foreground/50">/ authors</span>
                </nav>
                <h1 className="pb-8 border-b border-border text-4xl sm:text-5xl font-display font-normal uppercase leading-[1.05] text-foreground">Authors</h1>
                <ul className="divide-y divide-border border-b border-border">
                    {authors.map(a => (
                        <li key={a.login}>
                            <Link href={authorPath(a.login)} className="group flex items-center gap-4 py-4 hover:bg-muted/25 transition-colors">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={avatarUrl(a.login, 80)} alt="" width={40} height={40} loading="lazy" className="w-10 h-10 border border-border grayscale group-hover:grayscale-0 transition-[filter]" />
                                <span className="flex-1 min-w-0 font-mono text-sm font-bold text-foreground truncate">@{a.login}</span>
                                <span className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground tabular-nums">
                                    {a.skills.length} skill{a.skills.length === 1 ? "" : "s"}
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
                <p className="pt-6 text-xs text-muted-foreground leading-relaxed">
                    <Link href="/submit" className="text-foreground underline underline-offset-4">
                        Submit a skill
                    </Link>{" "}
                    to be listed here.
                </p>
            </section>
        </main>
    );
}
