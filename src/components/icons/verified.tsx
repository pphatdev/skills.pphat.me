/** Seal outline from Lucide's `badge-check` (ISC licence). */
const SEAL = "M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z";

/**
 * Verified-author mark: a filled seal with a check when the credit is proven, a faint outline
 * seal when it isn't. `label` is read out (and shown on hover); pass "" when nearby text says it.
 */
export function VerifiedBadge({ verified, label, className = "w-4 h-4" }: { verified: boolean; label: string; className?: string }) {
    return (
        <svg viewBox="0 0 24 24" role={label ? "img" : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : true} className={`shrink-0 ${verified ? "text-primary" : "text-muted-foreground/50"} ${className}`}>
            {label && <title>{label}</title>}
            {verified ? (
                <>
                    <path d={SEAL} fill="currentColor" />
                    <path d="m9 12 2 2 4-4" fill="none" stroke="hsl(var(--background))" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                </>
            ) : (
                <path d={SEAL} fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2.5 2" />
            )}
        </svg>
    );
}
