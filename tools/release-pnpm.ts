// The pnpm commands of the release dry run that are not packing
// (tools/release-dry-run.ts; runbook/client-kit-release.md, Dry run): which
// store the offline installs read, the version step, and the publish dry run.

import { readdirSync } from "node:fs";
import { join } from "node:path";

import { type PackedLibrary, run, type RunOptions } from "./release-steps.ts";

/**
 * The pnpm store the repository's own install uses (`pnpm store path`, run with
 * the real environment). The dry run's offline installs name it with
 * `--store-dir`, so they read the very store the setup install filled, wherever
 * the environment put it.
 */
export const storeDirectory = (root: string): string => {
  const path = run("pnpm", ["store", "path"], {
    cwd: root,
    env: process.env,
  }).trim();
  if (path === "") throw new Error("`pnpm store path` printed nothing.");
  return path;
};

/**
 * `pnpm publish <tarball> --dry-run` for each packed library, against
 * `registry` (the dry run passes an address nothing listens on), with public
 * access and lifecycle scripts off. Returns the failures.
 */
export const publishDryRun = (
  packed: readonly PackedLibrary[],
  registry: string,
  options: RunOptions,
): string[] =>
  packed.flatMap(library => {
    try {
      run(
        "pnpm",
        [
          "publish",
          library.tarball,
          "--access",
          "public",
          "--ignore-scripts",
          "--no-git-checks",
          "--dry-run",
          "--registry",
          registry,
        ],
        options,
      );
      return [];
    } catch (error) {
      return [error instanceof Error ? error.message : String(error)];
    }
  });

/**
 * Apply the pending changesets in `options.cwd` (`changeset version`), then
 * install again with `install` (lifecycle scripts off: pnpm's own
 * install-before-run is off in the scratch environment), since the manifests
 * changed. A changeset is any `.changeset/*.md` but README.md. With none
 * pending, as on the bump merge the release runs on, the versions are already
 * set and it does nothing: changesets 3 exits 1 there.
 */
export const applyPendingChangesets = (
  options: RunOptions,
  install: readonly string[],
): boolean => {
  const pending = readdirSync(join(options.cwd, ".changeset")).some(
    file => file.endsWith(".md") && file !== "README.md",
  );
  if (!pending) return false;
  run("pnpm", ["exec", "changeset", "version"], options);
  run("pnpm", install, options);
  return true;
};
