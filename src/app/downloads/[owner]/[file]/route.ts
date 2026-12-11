import { getSkill, getSkillZipEntries, getSkills } from "@/lib/skills";
import { makeZip } from "@/lib/zip";
import { STRICT_BUILD } from "@/lib/site";

export const dynamic = "force-static";
export const dynamicParams = false;

/** One `<name>.zip` per skill, unpacking to a `<name>/` folder ready for an agent's skills directory. */
export async function generateStaticParams() {
    const owned = (await getSkills()).filter(s => s.owner);
    // Static export needs at least one param; the placeholder answers 404.
    return owned.length ? owned.map(s => ({ owner: s.owner!, file: `${s.name}.zip` })) : [{ owner: "_", file: "_.zip" }];
}

/**
 * Served as a static file. The site links to /api/download/<owner>/<name> instead, which
 * counts the download and then returns this file.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ owner: string; file: string }> }) {
    const { owner, file } = await params;
    const skill = await getSkill(decodeURIComponent(owner), file.replace(/\.zip$/, ""));
    const entries = skill && (await getSkillZipEntries(skill));
    if (!entries) {
        // On Cloudflare Pages a skill whose files can't be read fails the build rather than ship a broken zip.
        if (skill && STRICT_BUILD) throw new Error(`Couldn't read every file of ${skill.id} for its .zip.`);
        return new Response("Not found", { status: 404 });
    }
    return new Response(makeZip(entries), { headers: { "Content-Type": "application/zip" } });
}
