/**
 * The files that make up the skill in `dir`, relative to it ("" is the repo root). Everything
 * under the folder counts (references/, scripts/, templates/...) except `node_modules` and
 * files that belong to another skill nested inside it, so a root skill doesn't swallow the
 * repo's other skills, and a parent folder doesn't count its children's files twice.
 *
 * `blobs` are every file path in the repo tree; `skillDirs` are the folders holding a SKILL.md.
 */
export function skillFiles(blobs: string[], dir: string, skillDirs: string[]): string[] {
    const base = dir ? `${dir}/` : "";
    const nested = skillDirs.filter(d => d !== dir && (base === "" || d.startsWith(base))).map(d => `${d}/`);
    return blobs
        .filter(b => b.startsWith(base) && !b.split("/").includes("node_modules") && !nested.some(n => b.startsWith(n)))
        .map(b => b.slice(base.length));
}
