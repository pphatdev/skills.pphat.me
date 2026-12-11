import type { Metadata } from "next";
import Link from "next/link";
import { BackButton } from "@/components/BackButton";
import { ErrorSheet, GHOST_ACTION, PRIMARY_ACTION } from "@/components/ErrorSheet";
import { NotFoundTerminal, type Destination } from "@/components/NotFoundTerminal";
import { getSkills, skillPath } from "@/lib/skills";

export const metadata: Metadata = {
    title: "Page not found",
    robots: { index: false },
};

/** The 404 (404.html in the static export): what's missing, and the nearest skills. */
export default async function NotFound() {
    const skills = await getSkills();
    const destinations: Destination[] = [
        ...skills.map(s => ({ path: skillPath(s.name), label: s.description.replace(/\s+/g, " ").trim() })),
        { path: "/submit", label: "Submit a skill" },
        { path: "/authors", label: "Everyone who wrote a skill" },
    ];
    return (
        <ErrorSheet
            code="404"
            sheet="err-404"
            tone="missing"
            eyebrow="error · not found"
            title="This sheet isn't in the set"
            actions={
                <>
                    <Link href="/#catalog" className={PRIMARY_ACTION}>
                        browse the catalog
                        <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
                    </Link>
                    <Link href="/submit" className={GHOST_ACTION}>
                        submit a skill
                    </Link>
                    <BackButton className={GHOST_ACTION} />
                </>
            }
            terminal={<NotFoundTerminal destinations={destinations} />}
        >
            The link may be old, or the skill was renamed or never published. Skills live at <code className="font-mono text-[0.9em] px-1 border border-border bg-muted/50">/skills/&lt;name&gt;</code>; the readout lists the closest matches.
        </ErrorSheet>
    );
}
