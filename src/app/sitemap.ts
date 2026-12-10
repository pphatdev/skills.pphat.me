import { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { getSkills, skillPath } from "@/lib/skills";

export const dynamic = "force-static";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const skills = await getSkills();
    const now = new Date();
    return [
        { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
        { url: `${SITE_URL}/submit`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
        ...skills.map(s => ({ url: `${SITE_URL}${skillPath(s.name)}`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.8 })),
    ];
}
