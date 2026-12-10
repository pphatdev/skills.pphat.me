import { ImageResponse } from "next/og";
import { SKILLS_REPO, SKILL_AGENTS, getSkills } from "@/lib/skills";

export const dynamic = "force-static";
export const alt = "Agent Skills: SKILL.md playbooks for Claude Code, Cursor, GitHub Copilot and more";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Site-wide share card (child routes inherit it). */
export default async function Image() {
    const count = (await getSkills()).length;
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
                    backgroundImage: "linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)",
                    backgroundSize: "48px 48px",
                }}
            >
                <div style={{ display: "flex", fontSize: 26, letterSpacing: 6, textTransform: "uppercase", color: "#8A96A3" }}>skills.pphat.me</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                    <div style={{ display: "flex", fontSize: 92, fontWeight: 800, lineHeight: 1.05 }}>Agent Skills</div>
                    <div style={{ display: "flex", fontSize: 38, color: "#B8C2CC", maxWidth: 960 }}>
                        {`${count ? `${count} ` : ""}SKILL.md playbooks for Claude Code, Cursor, Copilot and ${SKILL_AGENTS.length - 3} more agents`}
                    </div>
                </div>
                <div style={{ display: "flex", alignSelf: "flex-start", padding: "16px 24px", border: "1px solid #2A323C", background: "#12171D", fontSize: 30, fontFamily: "monospace" }}>
                    {`$ npx pphat add skill ${SKILLS_REPO}`}
                </div>
            </div>
        ),
        size
    );
}
