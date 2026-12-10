import { SITE_URL } from "@/lib/site";
import { SKILL_AGENTS, SKILLS_REPO, getSkills, skillPath } from "@/lib/skills";

export const dynamic = "force-static";

/** llms.txt (https://llmstxt.org): a plain-text map of the site for AI assistants and answer engines. */
export async function GET() {
    const skills = await getSkills();
    const lines = [
        "# Agent Skills",
        "",
        `> Free SKILL.md playbooks for AI coding agents (${SKILL_AGENTS.slice(0, 4).map(a => a.name).join(", ")} and more), installed with one command: \`npx pphat add skill ${SKILLS_REPO}\`.`,
        "",
        `Install one skill: \`npx pphat add skill ${SKILLS_REPO} --skill <name>\`. Target agents with \`-a <id>\` (${SKILL_AGENTS.map(a => a.id).join(", ")}).`,
        "",
        "## Skills",
        "",
        ...skills.map(s => `- [${s.name}](${SITE_URL}${skillPath(s.name)}): ${s.description.replace(/\s+/g, " ").trim()}`),
        "",
        "## Optional",
        "",
        `- [Source repository](https://github.com/${SKILLS_REPO})`,
        "",
    ];
    return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
