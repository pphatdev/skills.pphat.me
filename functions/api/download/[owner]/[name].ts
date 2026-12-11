import { catalogIds, count, type Ctx } from "../../../_shared/stats";

/**
 * GET /api/download/<owner>/<name>: counts one download of the skill, then returns its .zip
 * (built with the site at /downloads/<owner>/<name>.zip). The count never blocks the file.
 */
export async function onRequestGet({ request, env, params, waitUntil }: Ctx<"owner" | "name">): Promise<Response> {
    const id = `${params.owner}/${params.name}`;
    if (!(await catalogIds(request, env)).has(id)) return new Response("No such skill.", { status: 404 });
    const file = await env.ASSETS.fetch(new URL(`/downloads/${params.owner}/${params.name}.zip`, request.url).href);
    if (!file.ok) return new Response("This skill's download isn't available.", { status: 404 });
    waitUntil(count(request, env, "download", [id]).catch(() => 0));
    return new Response(file.body, {
        headers: {
            "Content-Type": "application/zip",
            "Content-Disposition": `attachment; filename="${params.name}.zip"`,
            "Cache-Control": "no-store",
            "X-Robots-Tag": "noindex",
        },
    });
}
