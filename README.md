# skills.pphat.me

The catalog site for [`pphatdev/skills`](https://github.com/pphatdev/skills): SKILL.md playbooks for AI coding agents, installed with the [`@pphatdev/registry`](https://www.npmjs.com/package/@pphatdev/registry) CLI.

```bash
npx pphat add skill pphatdev/skills
```

Moved out of [registry.pphat.me](https://registry.pphat.me), which now redirects `/skills` here and keeps the CLI docs (`/docs/skills/*`).

## Develop

```bash
pnpm install
pnpm dev
```

The catalog is read at build time from `pphatdev/skills` (the repo tree via the GitHub API, then each `.agents/skills/*/SKILL.md`). Set `GITHUB_TOKEN` to lift the API rate limit; see `example.env`. Agent logos come from [Simple Icons](https://simpleicons.org) (CC0).

## Deploy

Static export (`out/`) on Cloudflare Pages, project `skills`:

```bash
pnpm pages:deploy
```
