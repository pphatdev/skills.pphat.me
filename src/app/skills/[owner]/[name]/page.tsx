import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyCommand } from "@/components/CopyCommand";
import { CLI, SETUP_CMD } from "@/lib/install";
import { Markdown } from "@/lib/markdown";
import { SITE_URL } from "@/lib/site";
import { SKILL_AGENTS, SKILLS_REPO, getSkill, getSkillBody, getSkills, getSkillsShInstalls, skillPath } from "@/lib/skills";
import { SkillCounts } from "@/components/skills/SkillCounts";
import { authorPath, getCredit } from "@/lib/authors";
import { AuthorByline } from "@/components/skills/AuthorByline";
import { ContentRulers } from "@/components/home/ContentRulers";

export const dynamicParams = false;

export async function generateStaticParams() {
    const skills = await getSkills();
    // Static export needs at least one param; the placeholder 404s via notFound().
    const owned = skills.filter(s => s.owner);
    return owned.length ? owned.map(s => ({ owner: s.owner!, name: s.name })) : [{ owner: "_", name: "_" }];
}

const OG_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: "Agent Skills: SKILL.md playbooks for coding agents" };

type Props = { params: Promise<{ owner: string; name: string }> };

const skillFrom = async (params: Props["params"]) => {
    const { owner, name } = await params;
    return getSkill(decodeURIComponent(owner), name);
};

const clip = (s: string, n = 158) => (s.length > n ? `${s.slice(0, n - 1).replace(/\s+\S*$/, "").replace(/[\s.,;:–-]+$/, "")}…` : s);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const skill = await skillFrom(params);
    if (!skill) return { title: "Skill not found", robots: { index: false } };
    const title = `${skill.title} skill for Claude Code, Cursor & Copilot`;
    const description = clip(skill.description || `${skill.title}, a SKILL.md playbook for AI coding agents.`);
    const path = skillPath(skill.id);
    return {
        title,
        description,
        keywords: [skill.name, skill.id, `${skill.name} skill`, "SKILL.md", "agent skills", "claude code skill", "cursor skill", skill.category],
        alternates: { canonical: path },
        // A page-level openGraph object replaces the inherited one, so restate the site share card.
        openGraph: { type: "article", url: path, title, description, images: [OG_IMAGE] },
        twitter: { card: "summary_large_image", title, description, images: [OG_IMAGE] },
    };
}

export default async function SkillPage({ params }: Props) {
    const skill = await skillFrom(params);
    if (!skill) notFound();
    const body = await getSkillBody(skill);
    // The page renders its own h1 from the title, so drop a leading H1 from the body.
    const content = body.replace(/^#\s+.+\n?/, "").trim();
    const command = `${CLI.npm} add skill ${SKILLS_REPO} --skill ${skill.id}`;
    const url = `${SITE_URL}${skillPath(skill.id)}`;
    const credit = await getCredit(skill);
    const ownSkill = credit.author.toLowerCase() === SKILLS_REPO.split("/")[0].toLowerCase();
    const skillsSh = (await getSkillsShInstalls()).get(skill.id) ?? 0;
    const related = (await getSkills()).filter(s => s.category === skill.category && s.id !== skill.id).slice(0, 6);

    const jsonLd = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "TechArticle",
                "@id": `${url}#article`,
                headline: skill.title,
                name: skill.name,
                description: skill.description,
                url,
                inLanguage: "en",
                isPartOf: { "@id": `${SITE_URL}/#website` },
                author: ownSkill ? { "@type": "Person", name: "Sophat LEAT (PPhat)", url: "https://pphat.me" } : { "@type": "Person", name: credit.author, url: `https://github.com/${credit.author}` },
                about: { "@type": "SoftwareSourceCode", name: skill.name, codeRepository: skill.url, programmingLanguage: "Markdown" },
                keywords: [skill.category, skill.role, "SKILL.md", "agent skills"].filter(Boolean).join(", "),
            },
            {
                "@type": "BreadcrumbList",
                itemListElement: [
                    { "@type": "ListItem", position: 1, name: "Agent Skills", item: `${SITE_URL}/` },
                    { "@type": "ListItem", position: 2, name: "Catalog", item: `${SITE_URL}/#catalog` },
                    { "@type": "ListItem", position: 3, name: skill.id, item: url },
                ],
            },
        ],
    };

    return (
        <main className="flex-1 relative">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
            <article className="relative container mx-auto max-w-5xl px-4 sm:px-6 py-12 sm:py-16">
                <ContentRulers />
                <nav aria-label="Breadcrumb" className="mb-8 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                    <ol className="flex flex-wrap items-center gap-2">
                        <li>
                            <Link href="/" className="hover:text-foreground transition-colors">skills</Link>
                        </li>
                        <li aria-hidden>/</li>
                        <li>
                            <Link href="/#catalog" className="hover:text-foreground transition-colors">{skill.category}</Link>
                        </li>
                        <li aria-hidden>/</li>
                        {skill.owner && (
                            <>
                                <li>
                                    <Link href={authorPath(skill.owner)} className="normal-case tracking-normal hover:text-foreground transition-colors">{skill.owner}</Link>
                                </li>
                                <li aria-hidden>/</li>
                            </>
                        )}
                        <li aria-current="page" className="text-foreground normal-case tracking-normal">{skill.name}</li>
                    </ol>
                </nav>

                <header className="flex flex-col gap-4 pb-8 border-b border-border">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                        {skill.role && <span className="px-1.5 border border-border">{skill.role}</span>}
                        {skill.invocable && <span className="px-1.5 border border-border normal-case tracking-normal">/{skill.name}</span>}
                        <span className="tabular-nums">
                            {skill.files.length} file{skill.files.length === 1 ? "" : "s"}
                        </span>
                        <span aria-hidden className="text-muted-foreground/40">·</span>
                        <SkillCounts id={skill.id} skillsSh={skillsSh} />
                    </div>
                    <h1 className="text-4xl sm:text-5xl font-display font-normal uppercase leading-[1.05] text-foreground">
                        {skill.title}
                        <span className="block mt-3 font-mono text-base font-bold normal-case text-muted-foreground">{skill.id}</span>
                    </h1>
                    {skill.description && <p className="text-base text-muted-foreground leading-relaxed">{skill.description}</p>}
                    <AuthorByline name={skill.id} credit={credit} />
                    <div className="flex flex-col gap-2 pt-2">
                        <h2 className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Install</h2>
                        <CopyCommand setup={SETUP_CMD.npm} command={command} />
                        <a
                            href={`/api/download/${skill.id}`}
                            download={`${skill.name}.zip`}
                            rel="nofollow"
                            className="self-start inline-flex items-center gap-2 h-9 px-3 border border-border font-mono text-[11px] uppercase tracking-widest text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors"
                        >
                            download .zip <span className="normal-case tracking-normal text-muted-foreground/60">{skill.name}/ · {skill.files.length} file{skill.files.length === 1 ? "" : "s"}</span>
                        </a>
                        <p className="text-xs text-muted-foreground">
                            Works with {SKILL_AGENTS.slice(0, 3).map(a => a.name).join(", ")} and {SKILL_AGENTS.length - 3} more agents. Add <code className="font-mono">-a claude</code> to pick a target.
                        </p>
                    </div>
                </header>

                <div className="py-6 text-[15px] text-muted-foreground">
                    {content ? <Markdown source={content} /> : <p>The SKILL.md for this skill could not be loaded at build time. Read it on GitHub.</p>}
                </div>

                <section className="py-8 border-t border-border" aria-labelledby="files">
                    <h2 id="files" className="mb-4 font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Files</h2>
                    <ul className="flex flex-col gap-1 font-mono text-sm">
                        {skill.files.map(f => (
                            <li key={f}>
                                <a href={`${skill.url.replace("/tree/", "/blob/")}/${f}`} target="_blank" rel="noopener noreferrer" className="text-foreground hover:underline underline-offset-4">
                                    {skill.folder}/{f}
                                </a>
                            </li>
                        ))}
                    </ul>
                    <a href={skill.url} target="_blank" rel="noopener noreferrer" className="inline-block mt-4 font-mono text-[11px] uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors">
                        view source on github ↗
                    </a>
                </section>

                {related.length > 0 && (
                    <section className="py-8 border-t border-border" aria-labelledby="related">
                        <h2 id="related" className="mb-4 font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">More {skill.category} skills</h2>
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-border border border-border">
                            {related.map(r => (
                                <li key={r.id} className="bg-background">
                                    <Link href={skillPath(r.id)} className="flex flex-col gap-1 p-4 h-full hover:bg-muted/25 transition-colors">
                                        <span className="font-mono text-sm font-bold text-foreground">{r.id}</span>
                                        <span className="text-xs text-muted-foreground line-clamp-2">{r.description}</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
            </article>
        </main>
    );
}
