import Link from "next/link";
import { Brackets } from "../Brackets";
import { VerifiedBadge } from "../icons/verified";
import { authorPath, avatarUrl, type Credit } from "@/lib/authors";
import { verifyIssueUrl } from "@/lib/skill-draft";
import { SKILLS_REPO } from "@/lib/skills";

/**
 * "by @login" under a skill's title: avatar, link to the author page, whether the credit
 * is verified, where an import came from, and a link to claim the skill with a [Verify]
 * issue when it isn't.
 */
export function AuthorByline({ name, credit }: { name: string; credit: Credit }) {
    const { author, verified, source, issue, submittedBy } = credit;
    return (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[11px] text-muted-foreground">
            <Link href={authorPath(author)} className="group inline-flex items-center gap-3 hover:text-foreground transition-colors">
                <span className="relative shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={avatarUrl(author, 96)} alt="" width={44} height={44} loading="lazy" className="w-11 h-11 border border-border grayscale group-hover:grayscale-0 transition-[filter]" />
                    <Brackets size={5} inset={-3} />
                </span>
                <span className="flex flex-col gap-1">
                    <span className="uppercase tracking-widest text-[9px] text-muted-foreground/60">author</span>
                    <span className="inline-flex items-center gap-1.5 text-sm text-foreground font-bold leading-none">
                        @{author}
                        <VerifiedBadge
                            verified={verified}
                            label={verified ? "Verified author: they submitted it, own its source repo, or passed a [Verify] check." : "Unverified: credited to the source repo's owner, who hasn't confirmed it yet."}
                        />
                    </span>
                </span>
            </Link>
            {source && (
                <a href={`https://github.com/${source.repo}${source.sha ? `/tree/${source.sha}${source.path ? `/${source.path}` : ""}` : ""}`} target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors">
                    from {source.repo} ↗
                </a>
            )}
            {submittedBy && <span>submitted by @{submittedBy}</span>}
            {issue && (
                <a href={`https://github.com/${SKILLS_REPO}/issues/${issue}`} target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors tabular-nums">
                    #{issue} ↗
                </a>
            )}
            <a href={verifyIssueUrl(name)} target="_blank" rel="noopener noreferrer" className="ml-auto uppercase tracking-widest text-[10px] text-muted-foreground/60 hover:text-foreground transition-colors" title="Wrote this skill? Open a [Verify] issue with a repo you own that holds it.">
                your skill? claim it ↗
            </a>
        </div>
    );
}
