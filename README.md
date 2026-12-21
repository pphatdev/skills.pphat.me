# skills.pphat.me

The catalog site for [`pphatdev/skills`](https://github.com/pphatdev/skills): SKILL.md playbooks for AI coding agents, installed with the [`@pphatdev/registry`](https://www.npmjs.com/package/@pphatdev/registry) CLI.

```bash
npm install -g @pphatdev/registry@latest   # once: the CLI ships as `pphat`
pphat add skill pphatdev/skills
```

There's no npm package named `pphat`, so `npx pphat` fails: install the package globally, then run `pphat`. For a one-off run without it: `npx -p @pphatdev/registry@latest pphat add skill pphatdev/skills`.

Moved out of [registry.pphat.me](https://registry.pphat.me), which now redirects `/skills` here and keeps the CLI docs (`/docs/skills/*`).

## Develop

```bash
pnpm install
pnpm dev
```

The catalog is read at build time from `pphatdev/skills` (the repo tree via the GitHub API, then each `.agents/skills/<owner>/<skill>/SKILL.md`; the owner folder is the author's GitHub handle). Set `GITHUB_TOKEN` to lift the API rate limit; see `example.env`. Agent logos come from [Simple Icons](https://simpleicons.org) (CC0).

## Deploy

Static export (`out/`) on Cloudflare Pages, project `skills`:

```bash
pnpm pages:deploy
```
