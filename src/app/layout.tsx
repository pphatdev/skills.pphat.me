import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono, Bitcount_Grid_Double } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ScrollToTop from "@/components/ScrollToTop";
import { ThemeProvider } from "@/components/ThemeProvider";
import { REGISTRY_URL, SITE_URL } from "@/lib/site";

const jakarta = Plus_Jakarta_Sans({
    subsets: ["latin"],
    weight: ["400", "500", "600", "700", "800"],
    variable: "--font-sans",
});

/** Dot-matrix display face: headings, stat numbers and the ស./SKIllS wordmark. */
const bitcount = Bitcount_Grid_Double({
    subsets: ["latin"],
    weight: ["400"],
    variable: "--font-display",
    // next/font has no metrics for this pixel face, so it can't size a fallback (it warns
    // on every build). Opt out and fall back to a monospace, the closest shape.
    adjustFontFallback: false,
    fallback: ["ui-monospace", "monospace"],
});

const jetbrainsMono = JetBrains_Mono({
    subsets: ["latin"],
    weight: ["400", "500", "600", "700", "800"],
    variable: "--font-mono",
});

const DESCRIPTION = "Free SKILL.md playbooks for AI coding agents (Claude Code, Cursor, GitHub Copilot and more), installed with the @pphatdev/registry CLI: pphat add skill pphatdev/skills.";

export const metadata: Metadata = {
    metadataBase: new URL(SITE_URL),
    title: {
        default: "Agent Skills · SKILL.md playbooks for coding agents",
        template: "%s | Agent Skills",
    },
    description: DESCRIPTION,
    keywords: ["agent skills", "SKILL.md", "claude code", "cursor", "github copilot", "ai coding agent", "pphat"],
    authors: [{ name: "Sophat LEAT (pphat)", url: "https://pphat.me" }],
    creator: "Sophat LEAT (pphat)",
    publisher: "pphat",
    openGraph: {
        type: "website",
        locale: "en_US",
        url: SITE_URL,
        title: "Agent Skills · SKILL.md playbooks for coding agents",
        description: DESCRIPTION,
        siteName: "pphat skills",
    },
    twitter: {
        card: "summary_large_image",
        title: "Agent Skills · SKILL.md playbooks for coding agents",
        description: DESCRIPTION,
        creator: "@pphatdev",
    },
    icons: {
        icon: [
            { url: "/logo.svg", type: "image/svg+xml" },
            { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
            { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
        ],
        apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
    manifest: "/site.webmanifest",
};

const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
        {
            "@type": "WebSite",
            "@id": `${SITE_URL}/#website`,
            name: "Agent Skills",
            url: SITE_URL,
            inLanguage: "en",
            author: { "@type": "Person", name: "Sophat LEAT (PPhat)", url: "https://pphat.me" },
            // Installed with the registry CLI; documented on the registry site.
            isRelatedTo: { "@type": "WebSite", name: "@pphatdev/registry", url: REGISTRY_URL },
        },
    ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    return (
        <html
            lang="en"
            className={`${jakarta.variable} ${jetbrainsMono.variable} ${bitcount.variable} h-full scroll-smooth motion-reduce:scroll-auto scroll-pt-20 antialiased`}
            data-scroll-behavior="smooth"
            suppressHydrationWarning
        >
            <head>
                <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
            </head>
            <body className="min-h-full flex flex-col font-sans bg-background text-foreground transition-colors duration-300 relative">
                <ThemeProvider>
                    <div className="fixed inset-0 pointer-events-none -z-20 h-full w-full bg-[linear-gradient(to_bottom,transparent_0%,hsl(var(--background))_90%),radial-gradient(ellipse_at_center,transparent_50%,hsl(var(--primary)/0.05)_100%)]"></div>
                    <Header />
                    <div className="flex-1 flex flex-col relative pt-20 md:pt-24 dock:pt-0">{children}</div>
                    <Footer />
                    <ScrollToTop />
                </ThemeProvider>
            </body>
        </html>
    );
}
