import type { Metadata } from "next";
import Link from "next/link";
import SkillSubmit from "@/components/skills/SkillSubmit";
import { SideRulers } from "@/components/home/SideRulers";
import { SkillColumn } from "@/components/skills/SkillMarquee";
import { SKILLS_REPO, getSkills } from "@/lib/skills";

const OG_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: "Agent Skills: SKILL.md playbooks for coding agents" };
const description = `Write a SKILL.md for AI coding agents or import one from your repo, and submit it to ${SKILLS_REPO} for review. A live preview checks the format the CLI and catalog expect.`;

export const metadata: Metadata = {
    title: "Submit a skill",
    description,
    alternates: { canonical: "/submit" },
    openGraph: { url: "/submit", title: "Submit a skill · Agent Skills", description, images: [OG_IMAGE] },
    twitter: { card: "summary_large_image", title: "Submit a skill · Agent Skills", description, images: [OG_IMAGE] },
};

/** Submit a skill: the form and live SKILL.md preview, submitted as an issue a bot validates and publishes. */
export default async function SubmitPage() {
    const skills = await getSkills();
    const taken = skills.map(s => s.id);
    const items = skills.map(({ name, id, category, invocable }) => ({ name, id, category, invocable }));
    return (
        <main className="flex-1 relative">
            <section className="relative py-12 sm:py-16">
                <SideRulers edges="top" />
                <SideRulers edges="right" scroll />
                <div className="relative container mx-auto max-w-6xl px-4 sm:px-6 flex flex-col gap-10">
                    {/* one column of every skill drifting down the left gutter (wide screens only) */}
                    <SkillColumn skills={items} reverse className="hidden dock:block right-full -mr-2" />
                    <div className="flex flex-col gap-3 max-w-2xl">
                        <nav aria-label="Breadcrumb" className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
                            <Link href="/" className="hover:text-foreground transition-colors">
                                <span className="text-primary">{"//"}</span> skills
                            </Link>{" "}
                            <span className="text-muted-foreground/50">/ submit</span>
                        </nav>
                        <h1 className="text-4xl sm:text-5xl font-display font-normal uppercase leading-[1.05] text-foreground">Submit a skill</h1>
                        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                            Write a playbook your agent can follow, check it in the live preview, then submit it as an issue in <code className="font-mono text-[0.9em] px-1 border border-border bg-muted/50">{SKILLS_REPO}</code>. A bot checks it, a maintainer reviews it, and once it&apos;s approved the bot publishes it and anyone can install it with{" "}
                            <code className="font-mono text-[0.9em] px-1 border border-border bg-muted/50">pphat add skill</code>.
                        </p>
                    </div>
                    <SkillSubmit taken={taken} />
                </div>
            </section>
        </main>
    );
}
