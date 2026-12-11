"use client";

import React, { useState } from "react";

const CopyGlyph = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" aria-hidden>
        <rect width="13" height="13" x="9" y="9" />
        <path d="M5 15H3V3h12v2" />
    </svg>
);

/** Copy button for a piece of text (command or code); shows "OK" for 2s after copying. */
export function CopyButton({ text, label = "Copy", className = "" }: { text: string; label?: string; className?: string }) {
    const [done, setDone] = useState(false);
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(text);
            setDone(true);
            setTimeout(() => setDone(false), 2000);
        } catch {
            /* clipboard unavailable */
        }
    };
    return (
        <button
            type="button"
            onClick={copy}
            title={label}
            aria-label={done ? "Copied" : label}
            className={`flex items-center justify-center w-8 h-8 shrink-0 border border-code-border text-code-muted hover:text-code-foreground hover:bg-code-header transition-colors cursor-pointer ${className}`}
        >
            {done ? <span className="text-[9px] font-bold">OK</span> : <CopyGlyph />}
        </button>
    );
}

/**
 * Dark `$ command` box with a copy button. `setup` adds a dimmed first row marked "once"
 * (e.g. installing the CLI), with its own copy button.
 */
export function CopyCommand({ command, tag, setup, className = "" }: { command: string; tag?: string; setup?: string; className?: string }) {
    const row = "flex items-center gap-2 h-10 pl-3 pr-1";
    return (
        <div className={`dark border border-code-border bg-code text-code-foreground font-mono text-[11px] sm:text-xs ${className}`}>
            {setup && (
                <div className={`${row} border-b border-dashed border-code-border text-code-muted`}>
                    <span className="select-none">$</span>
                    <code className="flex-1 min-w-0 truncate select-all" title={setup}>
                        {setup}
                    </code>
                    <span className="hidden sm:inline text-[9px] uppercase tracking-widest">once</span>
                    <CopyButton text={setup} label={`Copy: ${setup}`} />
                </div>
            )}
            <div className={row}>
                <span className="text-code-muted select-none">$</span>
                <code className="flex-1 min-w-0 truncate select-all" title={command}>
                    {command}
                </code>
                {tag && <span className="hidden sm:inline text-[9px] uppercase tracking-widest text-code-muted">{tag}</span>}
                <CopyButton text={command} label={`Copy: ${command}`} />
            </div>
        </div>
    );
}
