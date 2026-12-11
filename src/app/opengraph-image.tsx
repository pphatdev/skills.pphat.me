import { ImageResponse } from "next/og";
import { CLI, SETUP_CMD } from "@/lib/install";
import { GLYPH_GRID } from "@/components/BrandMark";
import { SKILLS_REPO, SKILL_AGENTS, getSkills } from "@/lib/skills";

export const dynamic = "force-static";
export const alt = "Agent Skills: SKILL.md playbooks for Claude Code, Cursor, GitHub Copilot and more";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
/** A Google font as TTF for Satori (it can't read WOFF2); null if it can't be fetched at build time. */
async function googleFont(family: string, weight: number): Promise<ArrayBuffer | null> {
    try {
        // An old user agent makes Google Fonts serve TTF.
        const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:wght@${weight}`, { headers: { "User-Agent": "Mozilla/4.0" } })).text();
        const url = css.match(/src:\s*url\(([^)]+)\)\s*format\('truetype'\)/)?.[1];
        return url ? await (await fetch(url)).arrayBuffer() : null;
    } catch {
        return null;
    }
}

/** The dot-matrix ស glyph (same grid as BrandGlyph) as an SVG data URI. */
function glyphUri() {
    const dots = GLYPH_GRID.flatMap((row, y) =>
        [...row].flatMap((ch, x) => (ch === "." ? [] : [`<circle cx="${x * 10 + 5}" cy="${y * 10 + 5}" r="4.5" fill="${ch === "H" ? "#34D399" : "#E6EBF0"}"/>`]))
    );
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${GLYPH_GRID[0].length * 10} ${GLYPH_GRID.length * 10}">${dots.join("")}</svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

/** Site-wide share card (child routes inherit it). */
export default async function Image() {
    const count = (await getSkills()).length;
    // The site's faces: Bitcount Grid Double (display), Plus Jakarta Sans (text), JetBrains Mono (code).
    const [dot, sans, mono] = await Promise.all([googleFont("Bitcount Grid Double", 400), googleFont("Plus Jakarta Sans", 500), googleFont("JetBrains Mono", 500)]);
    const fonts = [
        ...(dot ? [{ name: "Bitcount", data: dot, weight: 400 as const, style: "normal" as const }] : []),
        ...(sans ? [{ name: "Jakarta", data: sans, weight: 500 as const, style: "normal" as const }] : []),
        ...(mono ? [{ name: "Mono", data: mono, weight: 500 as const, style: "normal" as const }] : []),
    ];
    const display = dot ? "Bitcount" : "sans-serif";
    // Wordmark text size; the glyph is drawn at the font's cap height (6 dots ≈ 0.6em).
    const W = 76;
    const glyphH = Math.round(W * 0.603);
    const glyphW = Math.round((glyphH * GLYPH_GRID[0].length) / GLYPH_GRID.length);
    return new ImageResponse(
        (
            <div
                style={{
                    width: "100%",
                    height: "100%",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    padding: 72,
                    background: "#0C0F13",
                    color: "#E6EBF0",
                    fontFamily: "Jakarta",
                    backgroundImage: "linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)",
                    backgroundSize: "48px 48px",
                }}
            >
                {/* `ស./SKIllS` lockup: dot glyph at cap height, then the text in the display face. */}
                <div style={{ display: "flex", alignItems: "flex-end" }}>
                    <img src={glyphUri()} width={glyphW} height={glyphH} alt="" style={{ marginBottom: Math.round(W * 0.02), marginRight: 2 }} />
                    <div style={{ display: "flex", fontSize: W, lineHeight: 1, fontFamily: display, letterSpacing: -3, marginBottom: Math.round(-W * 0.2) }}>
                        <span style={{ color: "#34D399" }}>.</span>/SKIllS
                    </div>
                    <div style={{ display: "flex", marginLeft: 32, marginBottom: 4, fontSize: 22, letterSpacing: 4, textTransform: "uppercase", color: "#8A96A3", fontFamily: "Mono" }}>skills.pphat.me</div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                    <div style={{ display: "flex", fontSize: 104, lineHeight: 1.05, fontFamily: display }}>AGENT SKILLS</div>
                    <div style={{ display: "flex", fontSize: 38, color: "#B8C2CC", maxWidth: 960 }}>
                        {`${count ? `${count} ` : ""}SKILL.md playbooks for Claude Code, Cursor, Copilot and ${SKILL_AGENTS.length - 3} more agents`}
                    </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignSelf: "flex-start", gap: 10, padding: "16px 24px", border: "1px solid #2A323C", background: "#12171D", fontSize: 28, fontFamily: "Mono" }}>
                    <div style={{ display: "flex", color: "#8A96A3" }}>{`$ ${SETUP_CMD.npm}`}</div>
                    <div style={{ display: "flex" }}>{`$ ${CLI.npm} add skill ${SKILLS_REPO}`}</div>
                </div>
            </div>
        ),
        { ...size, fonts: fonts.length ? fonts : undefined }
    );
}
