import { Metadata } from "next";
import SkillsHero from "@/components/skills/SkillsHero";
import SkillMarquee from "@/components/skills/SkillMarquee";
import SkillCatalog, { type Owners } from "@/components/skills/SkillCatalog";
import { getCredit } from "@/lib/authors";
import SkillTargets from "@/components/skills/SkillTargets";
import { SITE_URL } from "@/lib/site";
import { SKILL_AGENTS, getAgentBrands, getSkills, getSkillsShInstalls, skillPath, type Skill } from "@/lib/skills";

/** Agents offered as `-a` toggles in the builder; the full list is in the targets table. */
const BUILDER_AGENTS = ["claude", "cursor", "copilot", "codex", "gemini", "windsurf", "cline", "opencode"];
const HERO_SPECIMENS = 6;

export async function generateMetadata(): Promise<Metadata> {
    const count = (await getSkills()).length;
    const description = `${count ? `${count} ` : ""}free AI agent skills (SKILL.md) for planning, debugging, testing, docs and security. Install them into Claude Code, Cursor, GitHub Copilot, Codex and ${SKILL_AGENTS.length - 4} more agents with the @pphatdev/registry CLI: pphat add skill pphatdev/skills.`;
    return {
        title: { absolute: "Agent Skills: SKILL.md playbooks for Claude Code, Cursor & Copilot" },
        description,
        keywords: ["agent skills", "SKILL.md", "claude code skills", "cursor skills", "copilot skills", "ai coding agent", "skills cli", "pphat add skill"],
        alternates: { canonical: "/" },
        openGraph: { url: "/", title: "Agent Skills · SKILL.md playbooks for coding agents", description },
        twitter: { card: "summary_large_image", title: "Agent Skills · SKILL.md playbooks for coding agents", description },
    };
}

/** Hero examples: the skills with the most files first (they show off the folder anatomy), then the rest. */
function pickSpecimens(skills: Skill[]) {
    return [...skills]
        .sort((a, b) => b.files.length - a.files.length || Number(b.invocable) - Number(a.invocable))
        .slice(0, HERO_SPECIMENS)
        .map(({ name, id, folder, description, invocable, files, category }) => ({ name, id, folder, description, invocable, files, category }));
}

export default async function SkillsPage() {
    const skills = await getSkills();
    const owners: Owners = Object.fromEntries(
        await Promise.all(skills.map(async s => {
            const c = await getCredit(s);
            return [s.id, { login: c.author, verified: c.verified }] as const;
        }))
    );
    const marquee = skills.map(({ name, id, category, invocable }) => ({ name, id, category, invocable }));
    const half = Math.ceil(marquee.length / 2);
    const agentMarks = (await getAgentBrands()).flatMap(a => (a.mark ? [{ id: a.id, name: a.name, mark: a.mark, light: a.light, dark: a.dark }] : []));
    const jsonLd = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "CollectionPage",
                "@id": `${SITE_URL}/#page`,
                url: `${SITE_URL}/`,
                name: "Agent Skills",
                description: "SKILL.md playbooks for AI coding agents, installed with one CLI command.",
                isPartOf: { "@id": `${SITE_URL}/#website` },
                mainEntity: { "@id": `${SITE_URL}/#list` },
            },
            {
                "@type": "ItemList",
                "@id": `${SITE_URL}/#list`,
                numberOfItems: skills.length,
                itemListElement: skills.map((s, i) => ({
                    "@type": "ListItem",
                    position: i + 1,
                    name: s.id,
                    description: s.description,
                    url: `${SITE_URL}${skillPath(s.id)}`,
                })),
            },
        ],
    };

    return (
        <main className="flex-1 relative flex flex-col">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
            <SkillsHero
                total={skills.length}
                categories={new Set(skills.map(s => s.category)).size}
                files={skills.reduce((n, s) => n + s.files.length, 0)}
                agents={SKILL_AGENTS.length}
                specimens={pickSpecimens(skills)}
                agentMarks={agentMarks}
                strip={<SkillMarquee id="all-skills" reverse skills={marquee.slice(0, half)} />}
            />
            <SkillMarquee skills={marquee.length > 1 ? marquee.slice(half) : marquee} className="border-b border-border/60" />
            <SkillCatalog skills={skills} owners={owners} skillsSh={Object.fromEntries(await getSkillsShInstalls())} agents={SKILL_AGENTS.filter(a => BUILDER_AGENTS.includes(a.id)).map(({ id, name }) => ({ id, name }))} />
            <SkillTargets />
        </main>
    );
}
