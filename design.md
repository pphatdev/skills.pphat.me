# Design System & Architecture Guidelines: `skills.pphat.me`

`skills.pphat.me` is the catalog site for `pphatdev/skills`, the SKILL.md playbooks installed with the `@pphatdev/registry` CLI. Built with **Next.js 16** (static export), **React 19** and **Tailwind CSS v4**.

---

## 🎨 1. Design Identity & Aesthetics

### A. Color Palette & HSL Tokens
The application utilizes a dark/light responsive color palette defined with HSL CSS custom variables in `globals.css` with `@theme inline` in Tailwind CSS v4:

| Token | Light Mode (Default) | Dark Mode | Usage |
| :--- | :--- | :--- | :--- |
| `--background` | `hsl(150 20% 99%)` | `hsl(212 22% 6%)` | Main viewport & canvas backdrop |
| `--foreground` | `hsl(200 20% 10%)` | `hsl(210 20% 96%)` | Primary text & icon defaults |
| `--card` / `--popover` | `hsl(0 0% 100%)` | `hsl(212 20% 9%)` | Cards, panels, dialogs (`bg-card`) |
| `--primary` | `hsl(162 88% 26%)` | `hsl(158 64% 52%)` | Brand accent (Emerald), active states, badges |
| `--accent` | `hsl(156 55% 94%)` | `hsl(160 40% 13%)` | Soft mint hover / selected fills |
| `--ring` | `hsl(162 80% 32%)` | `hsl(158 64% 52%)` | Focus outlines |
| `--muted` | `hsl(160 14% 95%)` | `hsl(212 16% 13%)` | Background fills for controls & pills |
| `--muted-foreground` | `hsl(200 8% 38%)` | `hsl(212 10% 66%)` | Secondary text |
| `--border` | `hsl(160 12% 88%)` | `hsl(212 14% 18%)` | Subtly defined component boundaries |
| `--destructive` / `--warning` / `--success` | red / amber / green | brighter variants | Status colors |
| `--code*` | same in both themes | same in both themes | Code & terminal surfaces: `bg-code`, `bg-code-header`, `border-code-border`, `text-code-foreground`, `text-code-muted` |

### B. Typography
- **Display & UI Font**: `Plus Jakarta Sans` (`font-sans`).
- **Code & Monospace**: `JetBrains Mono` (`font-mono`).

### C. Visual Effects & Glassmorphic Utilities
- **Glass Panels**: `.glass-panel` utility applies backdrop blur (`backdrop-blur-xl`), subtle borders, and glassmorphic translucency.
- **Ambient Radial Backlight Glow**: Components feature multi-layered radial blur glows (`bg-primary/15 rounded-none blur-2xl`) lighting up on hover.
- **Animations**:
  - `animate-ripple`: Concentric expanding ripple rings (`scale(0.8)` to `scale(2)`).
  - `animate-ping`: Live status indicator dot pulsing effect.
  - `animate-pulse-slow`: Subtle opacity breathing effect (`pulse-slow 3s infinite`).
  - **Page-load transform** (`src/app/template.tsx`): the template remounts on every navigation, so each page "plots in". `.page-enter` wipes the content in top-down (`clip-path`), lifts it 14px and unblurs it over 0.7s. Header, footer and nav sit in the layout and don't replay. It uses `backwards` fill, so no transform lingers to trap fixed descendants. Reduced motion turns it off.

---

> Split out of `registry.pphat.me`, whose design system (tokens, type, the square hairline "tech manual" style, `Brackets`, `SideRulers`, `TechField`, the nav bar and footer) this site reuses as is. Shared components were copied rather than packaged: when one changes in the registry, port it here too. `src/lib/brand.ts` mirrors the brand-colour half of the registry's `src/lib/icons.ts`.

## 🧩 2. The Skills page (`/`, `src/lib/skills.ts`, `src/components/skills/*`)

The site is this one page. The nav stays docked on the left rail the whole way down, on every page (`ALWAYS_LEFT_PAGES = ["/"]`, never the always-dark hero style). Docked, it has no box: the links are plain mono text on one full-height hairline that runs through their centre (drawn as segments in the gaps plus a screen-height run off each end, so nothing masks the page), and the active link is marked by its emerald index. The horizontal bar (below the `dock` size) keeps its card background, border and brackets so it stays readable over content; nav order: Skill (`/`), Submit (`/submit`), Doc and Registry (both on registry.pphat.me). Catalog and Agent are left out; the hero links and the page itself reach those sections. Docs links (how skills work, CLI reference, lockfile) are absolute URLs to `registry.pphat.me/docs/skills/*`. Same tech style as `/icons`: square, hairline borders, mono labels, side rulers, no glows. **Data** is read at build time from `pphatdev/skills`: the repo tree (GitHub API; `GITHUB_TOKEN` is used when set) and every `.agents/skills/*/SKILL.md` (raw), the same folder the CLI discovers. Each skill's `name`, `description` and `user-invocable` come from its frontmatter. Its category comes from the body's `Category:` line (design / development / testing / documentation / rules; none → `general`), along with the role after the dash, and its file list comes from the tree. If GitHub can't be reached the page still builds, with an empty-state catalog. `SKILL_AGENTS` mirrors the CLI's `SUPPORTED_AGENTS` and must be kept in step by hand.
- **Hero (`SkillsHero`), a technical drawing**: screen-tall from `md` (`dock:-mt-24`). No floating glyphs and no side rulers: the backdrop is the home hero's blueprint `TechField` (grid, cursor crosshair readout, edge rulers), theme-aware here, fading out toward the bottom. **Drawing title strip** (dashed, blurred) across the top: `dwg skl-001 · title skill registry · rev v1.5.1 · sheet 01 / 01 · scale 1 : 1`, and a green `live` / `hold` status square on the right. **Spec sheet (left):** `// skill registry · spec`, the h1 "Skills for your coding agent", the intro, and a 2×2 **title block** of readouts. Each cell is lettered A–D with a note: `skills` in .agents/skills, `agents` install targets, `categories`, `files`. Then `browse the catalog ↓` and `how skills work →`. **Right column:** a dark install box (npm / pnpm / bun switch over `pphat add skill pphatdev/skills`) stacked above Fig. 1. The switch also sets the runner in Fig. 1's command.
  - **Fig. 1, the install graph (right):** `InstallGraph.tsx`, a dark bracketed window. Its title bar has three square dots, `fig. 1 install graph` and stage tabs `01 detect · 02 fetch · 03 write · 04 lock` (the active one is bold). Below it sits the command `$ npx pphat add skill pphatdev/skills --skill <name> -a claude cursor copilot` (skill name in sky `#38bdf8`, copy button). Then a dot-grid canvas with one SVG node graph (viewBox 600×300): **SOURCE** (`pphatdev/skills`, `.agents/skills/<name>/`, `n files · N skills`) → `clone` → **CLI** (`pphat add skill`, four stage cells: the active one is sky and finished ones are emerald-tinted) → three **AGENT** nodes (real logo, id, `-a <id>`, folder, then `<name>/` once written). A `record` edge drops to a **LOCKFILE** node (`skills-lock.json +1`), and `+N more agents` sits under the targets. Each node has a header tag and a status corner: a hollow square when idle, a pulsing sky square while running, an emerald ✓ when done. Idle nodes are dimmed. Edges are dashed while pending, sky with `flow-draw` and a `wire-run` packet while active, and faint emerald once used. Stages: detect lights CLI → agents, fetch lights source → CLI, write lights CLI → agents and fills the folders, and lock lights CLI → lockfile and marks everything done. A log line under the graph (`[02/04] fetch …` plus a cursor) narrates each tick. A status bar of skill tabs (the six skills with the most files; click to pick) ends with `+N more`. Each stage is a 900ms tick, so a skill takes four, then the next one runs. Hovering holds it. Reduced motion shows the finished state with no packets.
  - **Detail A** (dark, inside the figure): a circled-A header with the skill name and file count, the folder tree (`├──` lines, SKILL.md first, then folders) beside the SKILL.md frontmatter folded like YAML, and a `$ … --skill <name>` line with copy.
- **Skill marquee (`SkillMarquee.tsx`, `#all-skills`)**: two scrolling lines that meet at the hero's bottom edge. The skills are split in half. Line 1 is the last row of the hero (its `strip` slot), drifting left → right. Line 2 is the section right after the hero, drifting right → left (`marquee` keyframe, translateX 0 → -50% on a doubled track; short lists repeat to at least 14 items per half). Both are server-rendered from `page.tsx`. Each cell is a hairline-bordered mono link to `/skills/<name>`: an emerald `/` (or `./` if not invocable), the name, and the category in tiny uppercase. The edges fade with a mask. Hovering pauses a line. Duplicate cells are `aria-hidden` and untabbable. Reduced motion stops them and lets them scroll by hand.
- **Catalog (`SkillCatalog`, `#catalog`)**: a header (`// catalog`, "Browse the skills", readouts `total` / `invocable` / `selected`), then a full-width bracketed workbench. The **toolbar** (sticky at `top-20`, or `top-0` on dock screens) has a `$ find` input (it matches the name, description and role), a `N matches` count, and a scrolling row of category tabs with counts; the active tab is inverted. The **grid** is hairline cells, 1 → 2 → 3 → 4 columns. Each card is a checkbox: a `001` index, category tag, a `/name` tag when invocable, a square tick, the mono name, the role, a three-line description, and a dashed footer with the file count, `details →` (the skill's page at `/skills/<name>`) and `source ↗`. A selected card gets a muted fill and a left bar.
- **Command builder** (dark, sticky to the bottom of the workbench): `builder`, a selection count (`interactive` when none), `-a` agent toggles (claude, cursor, copilot, codex, gemini, windsurf, cline, opencode; `auto-detect` when none), and an npm / pnpm / bun switch. It builds `pphat add skill pphatdev/skills [--skill a b] [-a x y] [-y]`, keeping the skills in catalog order; `-y` is added only when both skills and agents are set. It has `reset` and copy buttons.
- **Targets (`SkillTargets`, `#targets`)**: `// targets`, "Installs where your agent looks", a four-step bracketed pipeline (`[01] detect → [02] fetch → [03] write → [04] lock`), and a hairline table of all 19 agents with their **real logos**: a 32px bordered tile, the name over `-a <id>`, and the project folder (`.claude/skills/`…). Logos are Simple Icons (CC0, v16) marks for the 8 agents that have one (Claude Code, Cursor, GitHub Copilot, Gemini CLI, Windsurf, Cline, OpenCode, Zed). They are fetched at build time (`getAgentLogos`) and drawn as CSS masks, so no SVG markup is injected. Each tile is tinted per theme with `fitInk`: the brand colour where it clears 3:1 against that theme's background, otherwise near-black or near-white (`--ink-l` / `--ink-d`). Hovering a row shows a brand-coloured left edge. Agents with no published mark get a neutral monogram (`RC`, `AD`…), never an invented logo. A hatched `end · 19 / 19` cell fills the rest of the last row, and a dashed footnote credits Simple Icons. It ends with links to the CLI reference, the lockfile doc and the repo.
- **SEO**: metadata with the live skill count, a canonical URL, and JSON-LD `CollectionPage`, `ItemList` (each skill links to its GitHub folder) and `BreadcrumbList`. `/` is the only sitemap entry; `registry.pphat.me/skills` 301-redirects here.

## ✍️ 2b. Submit a skill (`/submit`, `src/lib/skill-draft.ts`, `SkillSubmit.tsx`)

There's no backend (static export). The page builds a `SKILL.md` in the browser and opens a prefilled **submission issue** in `pphatdev/skills`. The pipeline lives in that repo (issue forms in `.github/ISSUE_TEMPLATE/`, bot in `scripts/submissions/bot.mjs`, workflow `submissions.yml`):

| Issue | Opened from | Prefill (`/issues/new?template=…`) |
| --- | --- | --- |
| `[New]: <name>` | the form | `1-new-skill.yml`, `name`, `skill` (the SKILL.md) |
| `[Import]: owner/repo` | an unedited imported skill, a bulk row, or the bulk footer | `2-import-skills.yml`, `source`, `ref` (scanned branch), `skills` (folders, one per line) |
| `[Verify]: <name>` | "your skill? claim it ↗" on a skill page | `3-verify-author.yml`, `skill` |

Query keys are the forms' field ids: keep `skill-draft.ts` (`newIssueUrl`, `importIssueUrl`, `verifyIssueUrl`) in step with the YAML. After the issue opens: label `submission` → bot check (`validated` / `need-fix`) → maintainer `/approve`, `/needs-fix` or `/reject` → the bot commits the skill, records the author in `.agents/authors.json`, labels `published` and pings the site's deploy hook. The submit page lists those four steps under the button, with a link to open submissions.
- **Form (left)**: bordered card with numbered fields `[01]`–`[09]`:
  - **name**: kebab-case, auto-lowercased; checked against the existing catalog names.
  - **title**: optional; defaults from the name.
  - **description**: with a 1024 counter.
  - **category**: segmented buttons over `SKILL_CATEGORIES`.
  - **role**: optional.
  - **slash command**: a square switch for `user-invocable`.
  - **purpose**.
  - **workflow**: numbered steps that can be added and removed, and that grow with their text.
  - **rules**: Markdown.
- **Preview (right, sticky)**: a dark code panel with line numbers, the file path and a copy button. Frontmatter is muted, headings bold, and the `Category:` line in emerald.
- **Below the preview**:
  - a ✓ / ○ checklist;
  - the primary emerald **submit for review ↗** button (`[New]`), or **submit import for review ↗** (`[Import]`) for an imported skill that hasn't been edited, disabled until the checklist passes;
  - **download** and **reset** buttons;
  - a "try it first" note.
- **Output format**:
  - frontmatter: `name`, then `description: >-` folded at 78 columns (safe for `:`, quotes and `#`), then `user-invocable`;
  - `# Title`;
  - `Category: <Group> - <Role>`, which the catalog parser reads;
  - `## Purpose`, `## Workflow` and `## Rules`.
- **Behaviour**: past roughly 7.5k URL characters the [New] link is disabled and the page links the blank [New] form to paste the SKILL.md into (imports aren't affected: they send folder paths, not content). The draft is kept in `localStorage` and restored after hydration via `useSyncExternalStore` and a remount, with no setState in an effect.
- **Import from your repo**: a `$ import` bar above the form accepts `owner/repo` or any GitHub link (`/tree/<branch>/<dir>` or `/blob/…/SKILL.md` narrows the scan to that folder). It runs in the browser and only talks to GitHub:
  1. `GET /repos/{o}/{r}` for the default branch.
  2. `GET …/git/trees/{branch}?recursive=1` to list every `SKILL.md`, skipping `node_modules` (up to 40).
  3. Each file read from raw.githubusercontent.

  The list shows name, path, description and file count, each with a `use →` button. `fromSkillMd` maps frontmatter, the H1 and the `Category:` line to fields and keeps the rest **verbatim** in `body`. When `body` is set, the guided purpose / workflow / rules fields are swapped for a single body editor (with a `use guided fields instead` escape hatch).

  After an import:
  - an `↳ imported owner/repo/path` strip sits on the form. Unedited, it's submitted as `[Import]` and the bot copies the whole folder (scripts, templates) from the commit it checks; once edited (the rebuilt SKILL.md differs from the one at import), it's submitted as `[New]` with only the SKILL.md, and the strip says so;
  - an **"or install it from your repo today"** command appears: `npx pphat add skill owner/repo --skill <name>`.

  **Import all**: when a scan finds more than one skill, `import all →` swaps the list for a bulk view (`BulkImport`):
  - **Checklist:** every skill with a checkbox and a status. `ready` (emerald) rows are ticked by default. `in catalog`, `bad name`, `no description` and `empty` rows are disabled, with the reasons in a tooltip. Each row has `edit` (loads it into the form) and `submit ↗` (an `[Import]` issue for that one folder).
  - **Footer, `submit N skills for review ↗`:** one `[Import]` issue listing every ticked folder. The bot takes at most 20 per issue, so past that the button is disabled and the note asks for batches.
  - **Footer, `download .zip`:** a backup. Fetches every file of the ticked skills from raw (files over 1 MB are skipped) and packs `<name>/…` folders. `src/lib/zip.ts` is a dependency-free stored ZIP writer with CRC-32 and UTF-8 names.
  - **`or install them all from your repo today`:** `npx pphat add skill owner/repo`.

  Errors are readable for a missing or private repo, the anonymous rate limit (60 an hour), and a repo with no SKILL.md. The CSP's `connect-src` allows `https://api.github.com` for this.
- **Side column** (`SkillColumn` in `SkillMarquee.tsx`, wide screens with the docked rail only): one column of every skill in the left gutter, centred between the nav rail and the content, scrolling down (`marquee-y` keyframe on a doubled track). Names are set extra large as vertical display type (JetBrains Mono bold, `text-7xl`, uppercase, `vertical-rl` rotated to read bottom-up) at muted/35 in an 80px column: `/name` with an emerald slash, strung on one unbroken vertical hairline (a 24px segment before each name, 8px clear of the text), like the nav rail. It scrolls slowly, about 26s per name. (`size="3xl"` gives the smaller column used on author pages.) It is sticky to the viewport, so it runs beside the whole form, and fades at top and bottom. It's purely decorative: `pointer-events-none`, `select-none`, plain text (no links), `aria-hidden`. Reduced motion stops it.
- **Entry points**: `Submit` in the nav, `+ submit a skill →` under the catalog intro, and the sitemap.

## 👤 2c. Authors (`/authors`, `/authors/[login]`, `src/lib/authors.ts`, `AuthorByline.tsx`)

Read at build time from `.agents/authors.json` in `pphatdev/skills` (raw), which the submission bot writes: skill name → `{ author, verified, submittedBy, issue, type, source, … }`. Skills with no entry predate the bot and are credited to the repo owner (`pphatdev`, verified). Bad logins are dropped, and a missing or broken file just means everyone falls back to the owner.
- **Catalog cards** show the owner at the left of the card footer: a 16px avatar (grayscale until hover), `@login` linking to the author page and an emerald `✓` when verified, then `· N files`. `page.tsx` passes an `owners` map (skill → login, verified) to `SkillCatalog`, and `$ find` also matches the login (`@login` works too).
- **Byline** under each skill's description: GitHub avatar (grayscale until hover), `by @login` → author page, a `verified` (emerald) or `unverified` tag (an import credited to a repo owner who hasn't confirmed it), `from owner/repo ↗` pinned to the imported commit, `submitted by @x` when that's someone else, the `#issue ↗`, and on the right `your skill? claim it ↗` (a `[Verify]` issue). The page's JSON-LD `author` follows the credit.
- **`/authors/[login]`** (lower-cased login), a spec sheet in the hero's style (`max-w-5xl`, `ContentRulers`): a bracketed header card with a dashed title strip (`dwg aut-NNN` by author rank · `title author profile` · `sheet 01 / 01`, and an emerald `verified` or amber `partly verified` square), a 160px bracketed avatar (`fig. 1 · avatar`) beside `// author · profile`, `@LOGIN` in the display face, a one-line summary (skills, categories, slash commands) and `github.com/<login> ↗` / `all authors →`, then an A–D readout title block (skills, verified, categories, files). Below it: `install all N`, a `CopyCommand` with `--skill` and every skill of theirs; `by category`, a hairline index bar with one segment per category sized by its count (they wrap on narrow screens), linking to the groups; then the skills **grouped by category** (`// design ── 05`), as catalog-style cards (index, `/name`, an `unverified` tag when the credit isn't confirmed, name, role, three-line description, dashed footer with files, `details →`, `source ↗`) in a 1 → 2 → 3 column grid, closed by a hatched `end · <category>` cell. On `2xl` screens a `SkillColumn` (`size="3xl"`: 48px column, `text-3xl`, about 12s per name) of the author's own skills drifts down the page's right edge (`right-0` of `<main>`). **`/authors`** is an index sheet in the same style: a header card (title strip `dwg aut-000 · author index`, `N authors` status; `// authors · index`, `AUTHORS`, an intro, and an overlapping stack of the first six avatars, `+N` past that) with A–D readouts (authors, skills, verified as a % of skills, categories of 6). Then `// index`, a hairline table ranked by skills, then login: rank `001`, avatar (grayscale until hover) with `@login` over their categories, a **share of catalog** bar (grey for their share, emerald for the verified part, with the %), verified (`✓ all` or `n / N`), and the skill count in the display face with `→`; a hover left bar in emerald. Share and verified columns hide below `md`. A dashed footnote (`ranked by skills, then login`), then a dark bracketed `// your name here` call to action to `/submit`. The right-edge `SkillColumn` runs here too, with every skill. JSON-LD `CollectionPage` with an `ItemList` of authors. Both are in the sitemap. Avatars come from `avatars.githubusercontent.com`, already in the CSP's `img-src`.
- The site has to rebuild to show new skills and credits; the bot POSTs `SITE_DEPLOY_HOOK` (a Cloudflare Pages deploy hook) after each publish.

## 🌐 3. Footer
The registry footer, retargeted: the closing command is `npx pphat add skill pphatdev/skills` ("Add every skill with one command."), with "Read the docs" (registry skills docs) and GitHub (`pphatdev/skills`) buttons. The `site` column lists Catalog, Agents, Skills docs and Icon registry; the `source` column lists the npm package, Registry CLI, `pphatdev/skills` and this site's repo. The closing wordmark is the `ស./SKIllS` lockup (`BrandWordmark` in `src/components/BrandMark.tsx`), fitted to the footer's content box with container query units: the ស glyph as a dot matrix (the original traced glyph sampled on a 12-row grid, `GLYPH_GRID`), drawn at the display font's cap height, then `./SKIllS` set in the display font with the period in the accent. It is set in `text-muted` with the hook and period in `primary/25`.

**Display type.** Bitcount Grid Double 400 (`font-display`, a dot-matrix face) sets the large type only: the hero `h1`, section `h2`s, the footer's closing line, the skill page `h1` and the stat numbers, always uppercase and at `text-4xl` or larger (below that the dots blur). Body text stays Plus Jakarta Sans and labels/code JetBrains Mono.

**Logo.** `public/logo.svg` (dark grid tile: the dot glyph, then `./` drawn in the font's larger dots) is the source of the app icons and SVG favicon; the 16/32px favicons draw the glyph as crisp square pixels. `public/mark.svg` is the transparent version. The share image (`opengraph-image.tsx`) fetches Bitcount Grid Double, Plus Jakarta Sans and JetBrains Mono as TTF at build time for Satori, and falls back to the default font if that fails.
