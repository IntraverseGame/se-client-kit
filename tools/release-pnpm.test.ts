import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { applyPendingChangesets } from "./release-pnpm.ts";

// The bump merge the release runs on has only README.md and config.json in
// .changeset/: the dry run must not run `changeset version` there (changesets 3
// exits 1). `pnpm` is absent from PATH, so any command run would throw.
describe("applyPendingChangesets with nothing pending", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true });
  });

  it("runs nothing and reports none", () => {
    const cwd = mkdtempSync(join(tmpdir(), "release-changesets-"));
    dirs.push(cwd);
    mkdirSync(join(cwd, ".changeset"));
    writeFileSync(join(cwd, ".changeset", "README.md"), "# Changesets\n");
    writeFileSync(join(cwd, ".changeset", "config.json"), "{}\n");
    const env = { PATH: "" };
    expect(applyPendingChangesets({ cwd, env }, ["install"])).toBe(false);
  });

  it("treats any other .md as pending", () => {
    const cwd = mkdtempSync(join(tmpdir(), "release-changesets-"));
    dirs.push(cwd);
    mkdirSync(join(cwd, ".changeset"));
    writeFileSync(join(cwd, ".changeset", "a-change.md"), "---\n---\n");
    const env = { PATH: "" };
    expect(() => applyPendingChangesets({ cwd, env }, ["install"])).toThrow(
      /pnpm|ENOENT/u,
    );
  });
});
