"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

/**
 * next-themes injects an inline <script> that sets the theme class before paint
 * (no light/dark flash). React 19 warns when a client render meets an executable
 * <script>. So the script stays executable in the server HTML, where it runs, and
 * is typed as inert JSON on the client, where it must not run again. next-themes
 * marks that script `suppressHydrationWarning`, so the type difference is fine.
 */
const scriptProps = typeof window === "undefined" ? undefined : ({ type: "application/json" } as const);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
    return (
        <NextThemesProvider attribute="class" defaultTheme="system" enableSystem scriptProps={scriptProps}>
            {children}
        </NextThemesProvider>
    );
}
