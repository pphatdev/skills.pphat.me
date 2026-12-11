"use client";

/** history.back(), or home when the page was opened directly. */
export function BackButton({ className }: { className: string }) {
    return (
        <button type="button" onClick={() => (window.history.length > 1 ? window.history.back() : window.location.assign(new URL("/", window.location.origin).href))} className={className}>
            ← go back
        </button>
    );
}
