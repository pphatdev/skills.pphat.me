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

---

> Split out of `registry.pphat.me`, whose design system (tokens, type, the square hairline "tech manual" style, `Brackets`, `SideRulers`, `TechField`, the nav bar and footer) this site reuses as is. Shared components were copied rather than packaged: when one changes in the registry, port it here too. `src/lib/brand.ts` mirrors the brand-colour half of the registry's `src/lib/icons.ts`.

## 🧩 2. The Skills page (`/`, `src/lib/skills.ts`, `src/components/skills/*`)

The site is this one page. The nav stays docked on the left rail the whole way down (`ALWAYS_LEFT_PAGES = ["/"]`, never the always-dark hero style); nav order: Skill (`/`), Catalog (`#catalog`), Agent (`#targets`), Doc and Registry (both on registry.pphat.me). Docs links (how skills work, CLI reference, lockfile) are absolute URLs to `registry.pphat.me/docs/skills/*`. Same tech style as `/icons`: square, hairline borders, mono labels, side rulers, no glows. **Data** is read at build time from `pphatdev/skills`: the repo tree (GitHub API; `GITHUB_TOKEN` is used when set) and every `.agents/skills/*/SKILL.md` (raw), the same folder the CLI discovers. Each skill's `name`, `description` and `user-invocable` come from its frontmatter. Its category comes from the body's `Category:` line (design / development / testing / documentation / rules; none → `general`), along with the role after the dash, and its file list comes from the tree. If GitHub can't be reached the page still builds, with an empty-state catalog. `SKILL_AGENTS` mirrors the CLI's `SUPPORTED_AGENTS` and must be kept in step by hand.
- **Hero (`SkillsHero`), a technical drawing**: screen-tall from `md` (`dock:-mt-24`). No floating glyphs and no side rulers: the backdrop is the home hero's blueprint `TechField` (grid, cursor crosshair readout, edge rulers), theme-aware here, fading out toward the bottom. **Drawing title strip** (dashed, blurred) across the top: `dwg skl-001 · title skill registry · rev v1.5.1 · sheet 01 / 01 · scale 1 : 1`, and a green `live` / `hold` status square on the right. **Spec sheet (left):** `// skill registry · spec`, the h1 "Skills for your coding agent", the intro, and a 2×2 **title block** of readouts. Each cell is lettered A–D with a note: `skills` in .agents/skills, `agents` install targets, `categories`, `files`. Then a dark install box with an npm / pnpm / bun switch over `pphat add skill pphatdev/skills`, then `browse the catalog ↓` and `how skills work →`.
  - **Fig. 1, the install schematic (right):** a bracketed figure with a `fig. 1 / install schematic` caption and stage counters `01 detect · 02 fetch · 03 write · 04 lock`; the active stage is bold. Inside is one SVG (viewBox 600×280) with neutral blocks, corner ticks and dashed wires. **01 · SOURCE**: `pphatdev/skills`, six real skills as numbered rows (the ones with the most files first; click one to pick it), and `+N more · .agents/skills/`. **02 · CLI**: `pphat add skill` with a 2×2 grid of stage cells; the active one is inverted. It has in and out ports, and a dashed **skills-lock.json** box hangs below it. **03 · TARGETS** (x 404, w 180): `claude`, `cursor` and `copilot` boxes, each with its **real logo** (20px), `-a <id>` and its folder; during write, the skill name is cut to fit beside the logo. A dashed `+16 more agents` box shows a row of the other real marks at 12px (Gemini, Windsurf, Cline, OpenCode, Zed). The logos come from `getAgentBrands()`, shared with the targets table. Each is drawn as an alpha `<mask>` over a rect filled with that theme's ink (`--ink-l` / `--ink-d`, from `fitInk`), so it recolours with the theme. Dimension lines measure `N skills` under the source and `19 targets` over the targets. **Motion:** one stage per 900ms tick, four ticks per skill, then the next skill. On each stage the matching wires light up in the sky accent `#38bdf8`, draw in (`flow-draw`) and run a square packet along the path (CSS `offset-path`, `wire-run` keyframe). Fetch lights the active row's wire. Write lights every target wire and adds `<skill>/` to the target folders. Lock lights the lockfile. Detect lights the drawn targets. The active row gets a sky left bar, sky text and a circled **A** callout. Hovering the figure holds it. Reduced motion parks it on `write`, with no packets.
  - **Detail A** (dark, inside the figure): a circled-A header with the skill name and file count, the folder tree (`├──` lines, SKILL.md first, then folders) beside the SKILL.md frontmatter folded like YAML, and a `$ … --skill <name>` line with copy.
- **Catalog (`SkillCatalog`, `#catalog`)**: a header (`// catalog`, "Browse the skills", readouts `total` / `invocable` / `selected`), then a full-width bracketed workbench. The **toolbar** (sticky at `top-20`, or `top-0` on dock screens) has a `$ find` input (it matches the name, description and role), a `N matches` count, and a scrolling row of category tabs with counts; the active tab is inverted. The **grid** is hairline cells, 1 → 2 → 3 → 4 columns. Each card is a checkbox: a `001` index, category tag, a `/name` tag when invocable, a square tick, the mono name, the role, a three-line description, and a dashed footer with the file count and `source ↗`. A selected card gets a muted fill and a left bar.
- **Command builder** (dark, sticky to the bottom of the workbench): `builder`, a selection count (`interactive` when none), `-a` agent toggles (claude, cursor, copilot, codex, gemini, windsurf, cline, opencode; `auto-detect` when none), and an npm / pnpm / bun switch. It builds `pphat add skill pphatdev/skills [--skill a b] [-a x y] [-y]`, keeping the skills in catalog order; `-y` is added only when both skills and agents are set. It has `reset` and copy buttons.
- **Targets (`SkillTargets`, `#targets`)**: `// targets`, "Installs where your agent looks", a four-step bracketed pipeline (`[01] detect → [02] fetch → [03] write → [04] lock`), and a hairline table of all 19 agents with their **real logos**: a 32px bordered tile, the name over `-a <id>`, and the project folder (`.claude/skills/`…). Logos are Simple Icons (CC0, v16) marks for the 8 agents that have one (Claude Code, Cursor, GitHub Copilot, Gemini CLI, Windsurf, Cline, OpenCode, Zed). They are fetched at build time (`getAgentLogos`) and drawn as CSS masks, so no SVG markup is injected. Each tile is tinted per theme with `fitInk`: the brand colour where it clears 3:1 against that theme's background, otherwise near-black or near-white (`--ink-l` / `--ink-d`). Hovering a row shows a brand-coloured left edge. Agents with no published mark get a neutral monogram (`RC`, `AD`…), never an invented logo. A hatched `end · 19 / 19` cell fills the rest of the last row, and a dashed footnote credits Simple Icons. It ends with links to the CLI reference, the lockfile doc and the repo.
- **SEO**: metadata with the live skill count, a canonical URL, and JSON-LD `CollectionPage`, `ItemList` (each skill links to its GitHub folder) and `BreadcrumbList`. `/` is the only sitemap entry; `registry.pphat.me/skills` 301-redirects here.

## 🌐 3. Footer
The registry footer, retargeted: the closing command is `npx pphat add skill pphatdev/skills` ("Add every skill with one command."), with "Read the docs" (registry skills docs) and GitHub (`pphatdev/skills`) buttons. The `site` column lists Catalog, Agents, Skills docs and Icon registry; the `source` column lists the npm package, Registry CLI, `pphatdev/skills` and this site's repo.
