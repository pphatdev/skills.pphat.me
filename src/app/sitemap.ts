import { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { getSkills, skillPath } from "@/lib/skills";
import { authorPath, getAuthors } from "@/lib/authors";

export const dynamic = "force-static";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const [skills, authors] = await Promise.all([getSkills(), getAuthors()]);
    const now = new Date();
    return [
        { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
        { url: `${SITE_URL}/explore`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
        { url: `${SITE_URL}/submit`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
        { url: `${SITE_URL}/policy`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
        ...skills.map(s => ({ url: `${SITE_URL}${skillPath(s.id)}`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.8 })),
        { url: `${SITE_URL}/authors`, lastModified: now, changeFrequency: "weekly", priority: 0.4 },
        ...authors.map(a => ({ url: `${SITE_URL}${authorPath(a.login)}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.5 })),
    ];
}
