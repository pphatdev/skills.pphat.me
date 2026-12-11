"use client";

import { useEffect, useSyncExternalStore } from "react";
import { ErrorSheet, GHOST_ACTION, PRIMARY_ACTION, Terminal } from "./ErrorSheet";

const subscribe = () => () => {};

/** What the error boundary caught, narrowed: a thrown value isn't always an Error. */
function describe(error: unknown): { name: string; message: string; digest?: string } {
    if (error instanceof Error) return { name: error.name || "Error", message: error.message, digest: (error as Error & { digest?: string }).digest };
    return { name: "Thrown", message: typeof error === "string" ? error : "A value that isn't an Error was thrown." };
}

/** The body of error.tsx and global-error.tsx: what broke, and a retry. */
export function RuntimeError({ error, retry }: { error: unknown; retry: () => void }) {
    const path = useSyncExternalStore(subscribe, () => window.location.pathname, () => "");
    const { name, message, digest } = describe(error);

    useEffect(() => {
        console.error(error);
    }, [error]);

    return (
        <ErrorSheet
            code="ERR"
            sheet="err-runtime"
            tone="fault"
            eyebrow="error · runtime"
            title="Something broke while drawing this page"
            actions={
                <>
                    <button type="button" onClick={() => retry()} className={PRIMARY_ACTION}>
                        try again
                        <span aria-hidden className="transition-transform group-hover:rotate-180 duration-300">↻</span>
                    </button>
                    {/* a full load, not a client navigation: the app may be in a bad state */}
                    <button type="button" onClick={() => window.location.assign(new URL("/", window.location.origin).href)} className={GHOST_ACTION}>
                        back home
                    </button>
                    <a href="https://github.com/pphatdev/skills.pphat.me/issues/new" target="_blank" rel="noreferrer" className={GHOST_ACTION}>
                        report it ↗
                    </a>
                </>
            }
            terminal={
                <Terminal title="tty · skills.pphat.me">
                    <p>
                        <span className="text-code-muted select-none">$ </span>render <span className="text-sky-300 break-all">{path || "…"}</span>
                    </p>
                    <p className="text-red-400 break-words">
                        ✗ {name}
                        {message ? `: ${message}` : ""}
                    </p>
                    {digest && (
                        <p className="text-code-muted">
                            digest <span className="text-code-foreground">{digest}</span>
                        </p>
                    )}
                    <p className="pt-2 text-code-muted">→ try again usually fixes a hiccup; if it keeps happening, report it with the line above.</p>
                    <p className="pt-2">
                        <span className="text-code-muted select-none">$ </span>
                        <span aria-hidden className="inline-block w-2 h-[1.1em] align-text-bottom bg-code-foreground motion-safe:animate-pulse" />
                    </p>
                </Terminal>
            }
        >
            <title>Something broke · Agent Skills</title>
            The rest of the site is fine: this page hit an error in your browser. Try again, or head home and come back.
        </ErrorSheet>
    );
}
