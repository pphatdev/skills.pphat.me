"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Brackets } from "../Brackets";

/** Set once someone ticks "don't show this again". */
export const FOLDER_NOTICE_KEY = "skills.pphat.me:folder-notice-seen";

export function folderNoticeSeen(): boolean {
    try {
        return localStorage.getItem(FOLDER_NOTICE_KEY) === "1";
    } catch {
        return false;
    }
}

/**
 * Shown before the folder picker. Chromium follows a folder pick with its own "Upload N
 * files to this site?" prompt, which a page can't restyle or skip. This says first, in
 * the site's voice, that the folder is only read in this tab.
 */
export function FolderNotice({ open, onClose, onContinue }: { open: boolean; onClose: () => void; onContinue: () => void }) {
    const ref = useRef<HTMLDialogElement>(null);
    const primary = useRef<HTMLButtonElement>(null);
    const [skip, setSkip] = useState(false);
    const titleId = useId();
    const bodyId = useId();

    useEffect(() => {
        const d = ref.current;
        if (!d) return;
        if (open && !d.open) {
            d.showModal();
            primary.current?.focus(); // showModal would pick the checkbox, the first control
        }
        else if (!open && d.open) d.close();
    }, [open]);

    const go = () => {
        if (skip) {
            try {
                localStorage.setItem(FOLDER_NOTICE_KEY, "1");
            } catch {
                /* private mode: ask again next time */
            }
        }
        onContinue(); // still inside the click, so the browser lets it open the picker
    };

    return (
        <dialog
            ref={ref}
            onClose={onClose}
            onClick={e => e.target === e.currentTarget && onClose()} // a click on the backdrop
            aria-labelledby={titleId}
            aria-describedby={bodyId}
            className="folder-notice m-auto w-[min(34rem,calc(100vw-2rem))] overflow-visible bg-transparent p-0 text-foreground backdrop:bg-background/70 backdrop:backdrop-blur-sm"
        >
            <div className="relative border border-border bg-card/95 font-mono shadow-2xl shadow-black/40 backdrop-blur-xl">
                <Brackets size={12} inset={-1} />

                <div className="flex items-center justify-between h-10 px-4 border-b border-border text-[10px] uppercase tracking-widest text-muted-foreground">
                    <span>$ read folder</span>
                    <span className="flex items-center gap-2">
                        <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden />
                        local · this tab only
                    </span>
                </div>

                <div className="px-5 pt-5 pb-4 space-y-4">
                    <h2 id={titleId} className="text-lg font-bold tracking-tight">
                        Pick your skill folder
                    </h2>
                    <div id={bodyId} className="space-y-3 font-sans text-sm leading-relaxed text-muted-foreground">
                        <p>
                            Next, your browser asks to <span className="text-foreground">&ldquo;upload&rdquo;</span> the folder&apos;s files. That&apos;s just how
                            it words letting a page read a folder: the files stay in this tab, and nothing is sent anywhere until you open the issue yourself.
                        </p>
                        <p className="text-xs">
                            <span className="text-foreground">Tip:</span> drag the folder onto the import box instead and the browser reads it without asking.
                        </p>
                    </div>

                    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border border-dashed border-border px-4 py-3 text-[11px]">
                        <dt className="uppercase tracking-widest text-muted-foreground/70">reads</dt>
                        <dd>
                            every <code>SKILL.md</code> and the files next to it
                        </dd>
                        <dt className="uppercase tracking-widest text-muted-foreground/70">skips</dt>
                        <dd>
                            <code>.git</code>, <code>node_modules</code>, files over 1 MB
                        </dd>
                        <dt className="uppercase tracking-widest text-muted-foreground/70">sends</dt>
                        <dd>nothing, until you submit</dd>
                    </dl>
                </div>

                <div className="flex flex-wrap items-center gap-3 px-5 py-3 border-t border-border">
                    <label className="mr-auto flex items-center gap-2 text-[11px] text-muted-foreground cursor-pointer select-none">
                        <input type="checkbox" checked={skip} onChange={e => setSkip(e.target.checked)} className="accent-foreground cursor-pointer" />
                        don&apos;t show this again
                    </label>
                    <button
                        type="button"
                        onClick={onClose}
                        className="h-9 px-4 border border-border text-[11px] uppercase tracking-widest text-muted-foreground hover:text-foreground hover:bg-muted/40 cursor-pointer"
                    >
                        cancel
                    </button>
                    <button
                        type="button"
                        ref={primary}
                        onClick={go}
                        className="h-9 px-4 bg-foreground text-background text-[11px] uppercase tracking-widest font-bold cursor-pointer"
                    >
                        choose folder →
                    </button>
                </div>
            </div>
        </dialog>
    );
}
