import { getSkills, getSkillsShInstalls } from "@/lib/skills";

export const dynamic = "force-static";

/**
 * The catalog as JSON: every skill id, and its installs counted by skills.sh at build time.
 * The /api functions read it to accept only real skill ids when counting.
 */
export async function GET() {
    const [skills, skillsSh] = await Promise.all([getSkills(), getSkillsShInstalls()]);
    const body = { skills: skills.filter(s => s.owner).map(s => ({ id: s.id, name: s.name, owner: s.owner, skillsSh: skillsSh.get(s.id) ?? 0 })) };
    return Response.json(body);
}
