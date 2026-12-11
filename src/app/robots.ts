import { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
    // /api counts downloads; crawlers following links shouldn't add to them.
    return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/downloads/"] }, sitemap: `${SITE_URL}/sitemap.xml` };
}
