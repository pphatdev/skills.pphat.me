/**
 * Brand colours and contrast, from the Simple Icons dataset (CC0).
 * Lifted from registry.pphat.me's src/lib/icons.ts; keep the two in step.
 */

async function fetchJson<T>(url: string): Promise<T | null> {
    try {
        const res = await fetch(url, { cache: "force-cache" });
        return res.ok ? ((await res.json()) as T) : null;
    } catch {
        return null;
    }
}

/* ---------- brand colors + contrast ---------- */

/** Simple Icons dataset (CC0): official brand hex per slug. Pinned to a major version. */
const SIMPLE_ICONS_DATA = "https://cdn.jsdelivr.net/npm/simple-icons@16/data/simple-icons.json";

/** Registry names whose Simple Icons slug differs. */
const BRAND_SLUG_ALIASES: Record<string, string> = {
    html: "html5",
    nextjs: "nextdotjs",
    nodejs: "nodedotjs",
    handlebarsjs: "handlebarsdotjs",
    tor: "torproject",
    mcp: "modelcontextprotocol",
    sevenzip: "7zip",
};

/** Simple Icons' own title → slug rule. */
const siSlug = (title: string) =>
    title
        .toLowerCase()
        .replace(/\+/g, "plus")
        .replace(/\./g, "dot")
        .replace(/&/g, "and")
        .normalize("NFD")
        .replace(/[^a-z0-9]/g, "");

let brandMapPromise: Promise<Map<string, string>> | null = null;

function getBrandMap(): Promise<Map<string, string>> {
    brandMapPromise ??= (async () => {
        const rows = await fetchJson<{ title: string; slug?: string; hex: string }[]>(SIMPLE_ICONS_DATA);
        const map = new Map<string, string>();
        for (const r of Array.isArray(rows) ? rows : []) {
            if (/^[0-9a-f]{6}$/i.test(r.hex)) map.set(r.slug ?? siSlug(r.title), `#${r.hex.toUpperCase()}`);
        }
        return map;
    })();
    return brandMapPromise;
}

/** Official brand color for a registry icon, e.g. "kalilinux" → "#557C94"; null when unknown. */
export async function getBrandColor(name: string): Promise<string | null> {
    const map = await getBrandMap();
    return map.get(BRAND_SLUG_ALIASES[name] ?? name.replace(/-/g, "")) ?? null;
}

const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map(i => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG contrast ratio between two #RRGGBB colors (1–21). */
export function contrast(a: string, b: string): number {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
}

/** WCAG minimum for graphical objects such as icons. */
export const ICON_MIN_CONTRAST = 3;

/**
 * Ink that fits `surface`: the brand color when it clears 3:1 against it,
 * otherwise whichever of near-black / near-white reads better.
 */
export function fitInk(surface: string, brand: string | null): { ink: string; brand: boolean; ratio: number } {
    if (brand) {
        const ratio = contrast(brand, surface);
        if (ratio >= ICON_MIN_CONTRAST) return { ink: brand, brand: true, ratio };
    }
    const dark = "#18181B";
    const light = "#FAFAFA";
    const ink = contrast(dark, surface) >= contrast(light, surface) ? dark : light;
    return { ink, brand: false, ratio: contrast(ink, surface) };
}
