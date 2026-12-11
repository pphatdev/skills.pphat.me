import type { Metadata } from "next";
import Link from "next/link";
import { Brackets } from "@/components/Brackets";
import { ContentRulers } from "@/components/home/ContentRulers";
import SkillDirectory, { type DirectoryEntry } from "@/components/skills/SkillDirectory";
import SkillMarquee from "@/components/skills/SkillMarquee";
import { SITE_URL } from "@/lib/site";
import { SKILLS_REPO, getSkills, skillPath } from "@/lib/skills";
import { getSkillsShDirectory, skillsShUrl } from "@/lib/skills-sh";

export const metadata: Metadata = {
    title: "Explore skills.sh",
    description: "The most installed agent skills on skills.sh, from every repo, ranked by installs. Install any of them with the pphat CLI.",
    alternates: { canonical: "/explore" },
};

const LABEL = "font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground";
const fmt = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
/** Skills in the scrolling line along the top: the most installed. */
const MARQUEE = 40;

/** Skills from other repos, as listed on skills.sh: a directory, nothing is copied into the catalog. */
export default async function ExplorePage() {
    const [directory, skills] = await Promise.all([getSkillsShDirectory(), getSkills()]);
    // our own entries link to their page here when the name belongs to one owner only
    const local = new Map<string, string>();
    for (const s of skills) local.set(s.name, local.has(s.name) ? "" : skillPath(s.id));
    const entries: DirectoryEntry[] = directory.map(s => ({
        ...s,
        ...(s.source.toLowerCase() === SKILLS_REPO.toLowerCase() && local.get(s.skillId) ? { local: local.get(s.skillId) } : {}),
    }));

    const sources = new Set(directory.map(s => s.source.toLowerCase())).size;
    const installs = directory.reduce((n, s) => n + s.installs, 0);
    const jsonLd = {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        url: `${SITE_URL}/explore`,
        name: "Explore skills.sh",
        mainEntity: {
            "@type": "ItemList",
            numberOfItems: directory.length,
            itemListElement: directory.slice(0, 100).map((s, i) => ({ "@type": "ListItem", position: i + 1, name: s.id, url: skillsShUrl(s) })),
        },
    };

    return (
        <main className="flex-1 relative">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
            {/* the most installed skills, scrolling along the top; hover pauses, each opens on skills.sh */}
            <SkillMarquee
                label="Most installed skills"
                className="border-b border-border/60"
                skills={directory.slice(0, MARQUEE).map(s => ({ id: s.id, name: s.name, href: skillsShUrl(s), tag: fmt.format(s.installs) }))}
            />
            <section className="relative container mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
                <ContentRulers />
                <nav aria-label="Breadcrumb" className="mb-8 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                    <ol className="flex flex-wrap items-center gap-2">
                        <li>
                            <Link href="/" className="hover:text-foreground transition-colors">skills</Link>
                        </li>
                        <li aria-hidden>/</li>
                        <li aria-current="page" className="text-foreground">explore</li>
                    </ol>
                </nav>

                <header className="relative border border-border bg-background/70 backdrop-blur-sm">
                    <Brackets size={10} inset={-1} />
                    <div className="flex items-stretch h-9 border-b border-dashed border-border font-mono text-[10px] uppercase tracking-widest text-muted-foreground overflow-x-auto [scrollbar-width:none]">
                        {[
                            ["dwg", "exp-000"],
                            ["title", "skills.sh directory"],
                            ["sheet", "01 / 01"],
                        ].map(([k, v], i) => (
                            <span key={k} className={`flex items-center gap-2 shrink-0 px-4 ${i ? "border-l border-dashed border-border" : ""}`}>
                                <span className="text-muted-foreground/60">{k}</span>
                                <span className="text-foreground">{v}</span>
                            </span>
                        ))}
                        <span className="ml-auto flex items-center gap-2 shrink-0 px-4">
                            <span className="w-1.5 h-1.5 bg-primary" />
                            {directory.length} skills
                        </span>
                    </div>

                    <div className="flex flex-col gap-4 p-6 sm:p-8">
                        <span className={LABEL}>
                            <span className="text-primary">{"//"}</span> explore <span className="text-muted-foreground/50">· skills.sh</span>
                        </span>
                        <h1 className="text-4xl sm:text-5xl md:text-6xl font-display font-normal uppercase leading-[1.05] text-foreground">Explore</h1>
                        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl">
                            The most installed agent skills on{" "}
                            <a href="https://skills.sh" target="_blank" rel="noopener noreferrer" className="text-foreground underline decoration-border underline-offset-4 hover:decoration-primary">
                                skills.sh
                            </a>
                            , from every repo. They live in their authors&apos; repos, not in this catalog: the <code className="font-mono text-foreground">pphat</code> CLI installs any of them
                            straight from GitHub.
                        </p>
                    </div>

                    <dl className="grid grid-cols-2 md:grid-cols-4 border-t border-border font-mono">
                        {[
                            ["skills", String(directory.length), "most installed first"],
                            ["repos", String(sources), "distinct sources"],
                            ["installs", installs ? fmt.format(installs) : "", "total on skills.sh"],
                            ["top", directory[0] ? fmt.format(directory[0].installs) : "", directory[0]?.id ?? "none yet"],
                        ].map(([k, v, note], i) => (
                            <div key={k} className={`flex flex-col gap-0.5 px-4 sm:px-6 py-3 ${i % 2 ? "border-l border-border" : ""} ${i >= 2 ? "border-t md:border-t-0 border-border md:border-l" : ""}`}>
                                <dt className="flex items-center justify-between text-[9px] uppercase tracking-widest text-muted-foreground">
                                    {k}
                                    <span className="tabular-nums text-muted-foreground/50">{String.fromCharCode(65 + i)}</span>
                                </dt>
                                <dd className="text-3xl font-display tabular-nums text-foreground">{v && v !== "0" ? v : "--"}</dd>
                                <dd className="text-[10px] text-muted-foreground/70 truncate">{note}</dd>
                            </div>
                        ))}
                    </dl>
                </header>

                <section className="pt-10" aria-labelledby="directory">
                    <h2 id="directory" className={`flex items-center gap-3 mb-3 ${LABEL}`}>
                        <span className="text-primary">{"//"}</span>
                        directory
                        <span className="flex-1 h-px bg-border" />
                    </h2>
                    {directory.length ? (
                        <SkillDirectory entries={entries} />
                    ) : (
                        <div className="flex flex-col items-center gap-2 py-20 border border-border font-mono text-center">
                            <span className="text-[10px] uppercase tracking-widest text-muted-foreground">0 skills</span>
                            <span className="text-sm text-muted-foreground">skills.sh could not be reached at build time.</span>
                        </div>
                    )}
                    <p className="mt-4 font-mono text-[10px] leading-relaxed text-muted-foreground/70">
                        Listed from skills.sh search at build time and refreshed on every deploy. Install counts are skills.sh&apos;s. These skills are not reviewed by this catalog: read a
                        skill before you install it.
                    </p>
                </section>
            </section>
        </main>
    );
}
