import React from "react";

/**
 * Minimal Markdown → React renderer for SKILL.md bodies on the skill pages.
 * Block level: ATX headings, fenced code, lists, blockquotes, tables (as text rows), rules, paragraphs.
 * Inline: `code`, **bold**, *em*, [links](url). Everything is rendered as React text (no raw HTML),
 * so untrusted Markdown can't inject markup. An H1 becomes an h2: the page owns the h1.
 */

const SAFE_URL = /^(https?:|mailto:|\/|#|\.{0,2}\/)/i;

function inline(text: string, key = 0): React.ReactNode[] {
    const out: React.ReactNode[] = [];
    const re = /`([^`]+)`|\*\*([^*]+)\*\*|(?<![\w*])\*([^*\s][^*]*)\*(?!\w)|\[([^\]]+)\]\(([^)\s]+)\)/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
        if (m.index > last) out.push(text.slice(last, m.index));
        const k = `${key}-${m.index}`;
        if (m[1] !== undefined) out.push(<code key={k} className="px-1 py-0.5 bg-muted font-mono text-[0.85em] text-foreground">{m[1]}</code>);
        else if (m[2] !== undefined) out.push(<strong key={k} className="font-semibold text-foreground">{inline(m[2], key + 1)}</strong>);
        else if (m[3] !== undefined) out.push(<em key={k}>{inline(m[3], key + 1)}</em>);
        else if (m[4] !== undefined) {
            const href = m[5];
            out.push(
                SAFE_URL.test(href) ? (
                    <a key={k} href={href} className="underline underline-offset-4 decoration-border hover:decoration-foreground text-foreground" {...(/^https?:/.test(href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                        {inline(m[4], key + 1)}
                    </a>
                ) : (
                    m[4]
                )
            );
        }
        last = re.lastIndex;
    }
    if (last < text.length) out.push(text.slice(last));
    return out;
}

const H: Record<number, string> = {
    2: "mt-10 mb-4 text-2xl font-extrabold tracking-tight text-foreground",
    3: "mt-8 mb-3 text-lg font-bold text-foreground",
    4: "mt-6 mb-2 text-base font-bold text-foreground",
    5: "mt-6 mb-2 text-sm font-bold uppercase tracking-wider text-foreground",
    6: "mt-6 mb-2 text-sm font-bold text-muted-foreground",
};

export function Markdown({ source }: { source: string }) {
    const lines = source.replace(/\r\n?/g, "\n").split("\n");
    const blocks: React.ReactNode[] = [];
    let i = 0;
    const isBlockStart = (l: string) => /^(#{1,6}\s|```|~~~|>\s?|\s*[-*+]\s|\s*\d+[.)]\s|\|)/.test(l) || /^\s*([-*_])(\s*\1){2,}\s*$/.test(l);

    while (i < lines.length) {
        const line = lines[i];
        const k = blocks.length;

        if (!line.trim()) {
            i++;
            continue;
        }

        const fence = line.match(/^(```|~~~)\s*([\w+-]*)/);
        if (fence) {
            const body: string[] = [];
            i++;
            while (i < lines.length && !lines[i].startsWith(fence[1])) body.push(lines[i++]);
            i++;
            blocks.push(
                <pre key={k} className="dark my-5 overflow-x-auto border border-code-border bg-code text-code-foreground p-4 font-mono text-xs leading-relaxed">
                    <code data-lang={fence[2] || undefined}>{body.join("\n")}</code>
                </pre>
            );
            continue;
        }

        const h = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
        if (h) {
            const level = Math.max(h[1].length, 2);
            const Tag = `h${level}` as "h2";
            blocks.push(<Tag key={k} className={H[level]}>{inline(h[2])}</Tag>);
            i++;
            continue;
        }

        if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
            blocks.push(<hr key={k} className="my-8 border-border" />);
            i++;
            continue;
        }

        if (/^>\s?/.test(line)) {
            const body: string[] = [];
            while (i < lines.length && /^>\s?/.test(lines[i])) body.push(lines[i++].replace(/^>\s?/, ""));
            blocks.push(
                <blockquote key={k} className="my-5 border-l-2 border-border pl-4 text-muted-foreground">
                    <Markdown source={body.join("\n")} />
                </blockquote>
            );
            continue;
        }

        const list = line.match(/^(\s*)([-*+]|\d+[.)])\s+/);
        if (list) {
            const ordered = /\d/.test(list[2]);
            const items: string[] = [];
            const itemRe = ordered ? /^\s*\d+[.)]\s+(.*)$/ : /^\s*[-*+]\s+(.*)$/;
            while (i < lines.length && lines[i].trim()) {
                const it = lines[i].match(itemRe);
                if (it && lines[i].match(/^\s*/)![0].length <= list[1].length + 1) items.push(it[1]);
                else if (items.length) items[items.length - 1] += " " + lines[i].trim().replace(/^([-*+]|\d+[.)])\s+/, "· ");
                else break;
                i++;
            }
            const Tag = ordered ? "ol" : "ul";
            blocks.push(
                <Tag key={k} className={`my-4 flex flex-col gap-1.5 pl-5 ${ordered ? "list-decimal" : "list-disc"} marker:text-muted-foreground/60`}>
                    {items.map((t, j) => (
                        <li key={j} className="pl-1">
                            {inline(t.replace(/^\[([ xX])\]\s+/, (_, c) => (c === " " ? "☐ " : "☑ ")))}
                        </li>
                    ))}
                </Tag>
            );
            continue;
        }

        if (line.trimStart().startsWith("|")) {
            const rows: string[][] = [];
            while (i < lines.length && lines[i].trimStart().startsWith("|")) {
                const cells = lines[i++].trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim());
                if (!cells.every(c => /^:?-{2,}:?$/.test(c))) rows.push(cells);
            }
            const [head, ...rest] = rows;
            blocks.push(
                <div key={k} className="my-5 overflow-x-auto">
                    <table className="w-full border-collapse text-sm">
                        <thead>
                            <tr>
                                {head.map((c, j) => (
                                    <th key={j} className="border border-border px-3 py-2 text-left font-semibold text-foreground bg-muted/40">{inline(c)}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {rest.map((r, ri) => (
                                <tr key={ri}>
                                    {r.map((c, j) => (
                                        <td key={j} className="border border-border px-3 py-2 align-top">{inline(c)}</td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            );
            continue;
        }

        const para: string[] = [];
        while (i < lines.length && lines[i].trim() && (para.length === 0 || !isBlockStart(lines[i]))) para.push(lines[i++].trim());
        blocks.push(<p key={k} className="my-4 leading-relaxed">{inline(para.join(" "))}</p>);
    }

    return <>{blocks}</>;
}
