"use client"; // error boundaries are Client Components

import "./globals.css";
import { FONT_VARIABLES } from "./fonts";
import { RuntimeError } from "@/components/RuntimeError";

/**
 * The root layout itself threw, so this replaces the whole document: its own <html>,
 * styles and fonts, no header or footer, and the dark theme (the theme switcher lives
 * in the layout that failed).
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
    return (
        <html lang="en" className={`${FONT_VARIABLES} dark h-full antialiased`}>
            <body className="min-h-full flex flex-col font-sans bg-background text-foreground">
                <RuntimeError error={error} retry={retry} />
            </body>
        </html>
    );
}
