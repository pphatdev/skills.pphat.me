import { getSkills } from "@/lib/skills";

export const dynamic = "force-static";

/**
 * Cloudflare Pages `_redirects`: skill pages moved from /skills/<name> to /skills/<owner>/<name>
 * when the catalog was namespaced by author. Each bare name that one owner holds points to
 * that owner's page; a name held by several owners has no single target and is left out.
 */
export async function GET() {
    const skills = (await getSkills()).filter(s => s.owner);
    const owners = new Map<string, string[]>();
    for (const s of skills) owners.set(s.name, [...(owners.get(s.name) ?? []), s.id]);
    const lines = [...owners]
        .filter(([, ids]) => ids.length === 1)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([name, [id]]) => `/skills/${name} /skills/${id} 301`);
    return new Response(`${lines.join("\n")}\n`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
