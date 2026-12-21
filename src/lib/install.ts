/**
 * The install commands for the `pphat` CLI, per package manager. There's no npm package
 * named `pphat` (the bin ships in @pphatdev/registry), so `npx pphat` / `pnpm dlx pphat` /
 * `bunx pphat` alone fail: install the package globally first, then run `pphat` itself.
 */
export type Pkg = "npm" | "pnpm" | "bun";
export const PKGS: Pkg[] = ["npm", "pnpm", "bun"];

export const REGISTRY_PACKAGE = "@pphatdev/registry";

/** Step 1, once: put `pphat` on the PATH. */
export const SETUP_CMD: Record<Pkg, string> = {
    npm: `npm install -g ${REGISTRY_PACKAGE}@latest`,
    pnpm: `pnpm add -g ${REGISTRY_PACKAGE}@latest`,
    bun: `bun add -g ${REGISTRY_PACKAGE}@latest`,
};

/** Step 2: how to call it. Once it's installed globally, `pphat` is on the PATH for every package manager. */
export const CLI: Record<Pkg, string> = { npm: "pphat", pnpm: "pphat", bun: "pphat" };

/** One command with no global install, for text that can't show two steps (llms.txt). */
export const NPX_ONE_SHOT = `npx -p ${REGISTRY_PACKAGE}@latest pphat`;
