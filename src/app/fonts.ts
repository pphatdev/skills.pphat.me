import { Plus_Jakarta_Sans, JetBrains_Mono, Bitcount_Grid_Double } from "next/font/google";

/** The site's faces, shared by the root layout and global-error (which renders its own <html>). */
export const jakarta = Plus_Jakarta_Sans({
    subsets: ["latin"],
    weight: ["400", "500", "600", "700", "800"],
    variable: "--font-sans",
});

/** Dot-matrix display face: headings, stat numbers and the ស./SKIllS wordmark. */
export const bitcount = Bitcount_Grid_Double({
    subsets: ["latin"],
    weight: ["400"],
    variable: "--font-display",
    // next/font has no metrics for this pixel face, so it can't size a fallback (it warns
    // on every build). Opt out and fall back to a monospace, the closest shape.
    adjustFontFallback: false,
    fallback: ["ui-monospace", "monospace"],
});

export const jetbrainsMono = JetBrains_Mono({
    subsets: ["latin"],
    weight: ["400", "500", "600", "700", "800"],
    variable: "--font-mono",
});

/** Class names that define --font-sans, --font-mono and --font-display on <html>. */
export const FONT_VARIABLES = `${jakarta.variable} ${jetbrainsMono.variable} ${bitcount.variable}`;
