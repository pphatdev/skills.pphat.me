import { SITE_URL } from "@/lib/site";
import { CLI, NPX_ONE_SHOT, REGISTRY_PACKAGE, SETUP_CMD } from "@/lib/install";
import { SKILL_AGENTS, SKILLS_REPO, getSkills, skillPath } from "@/lib/skills";

export const dynamic = "force-static";

/** llms.txt (https://llmstxt.org): a plain-text map of the site for AI assistants and answer engines. */
export async function GET() {
    const skills = await getSkills();
    const lines = [
        "# Agent Skills",
        "",
        `> Free SKILL.md playbooks for AI coding agents (${SKILL_AGENTS.slice(0, 4).map(a => a.name).join(", ")} and more), installed with the \`${REGISTRY_PACKAGE}\` CLI.`,
        "",
        `Install the CLI once: \`${SETUP_CMD.npm}\`, then add every skill: \`${CLI.npm} add skill ${SKILLS_REPO}\`. Without a global install: \`${NPX_ONE_SHOT} add skill ${SKILLS_REPO}\` (there is no npm package named \`pphat\`, so a bare \`npx pphat\` fails).`,
        "",
        `Install one skill: \`${CLI.npm} add skill ${SKILLS_REPO} --skill <owner>/<name>\`. Target agents with \`-a <id>\` (${SKILL_AGENTS.map(a => a.id).join(", ")}).`,
        "",
        "## Skills",
        "",
        ...skills.map(s => `- [${s.id}](${SITE_URL}${skillPath(s.id)}): ${s.description.replace(/\s+/g, " ").trim()}`),
        "",
        "## Optional",
        "",
        `- [Explore skills.sh](${SITE_URL}/explore): the most installed skills from other repos on skills.sh; install one with \`${CLI.npm} add skill <owner>/<repo> --skill <name>\``,
        `- [Source repository](https://github.com/${SKILLS_REPO})`,
        "",
    ];
    return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
