import { json, readCounts, type Ctx } from "../_shared/stats";

/** GET /api/stats: install and download totals per skill id, cached for five minutes. */
export async function onRequestGet({ env }: Ctx): Promise<Response> {
    try {
        return json({ counts: await readCounts(env) }, 200, { "Cache-Control": "public, max-age=300" });
    } catch {
        // the pages fall back to the build-time skills.sh figures
        return json({ counts: {} }, 503);
    }
}
