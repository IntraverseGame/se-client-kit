import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { runStep } from "./fixtures/workflow-step.ts";
import { stepRun, workflow } from "./release-workflow-lines.ts";
import { jobNames, jobRange } from "./workflow-text.ts";

// The hosted playground's Pages workflow (.github/workflows/pages-playground.yml,
// RFC-013 D3): the build job holds no secret and no environment; the deploy
// job, in `pages-stage`, holds the staging sites' Pages credential and the
// project names (ADR-008: kept out of the repository), runs no repository code
// (only wrangler, from the lockfile, on the site the build job made, checked
// against its digest), and refuses a project name another site uses, which
// would replace that site with the test vectors. The names here are
// placeholders.

const lines = workflow("pages-playground.yml");
const jobText = (name: string): string =>
  lines
    .slice(...jobRange(lines, name))
    .map(line => line.raw)
    .join("\n");

const secretsIn = (text: string): string[] =>
  [...new Set(text.match(/secrets\.[A-Z_]+/gu) ?? [])].toSorted();

const STEP = stepRun("deploy", "Require the Pages settings", lines);
const ENV = {
  CLOUDFLARE_API_TOKEN: "placeholder-token-value",
  CLOUDFLARE_ACCOUNT_ID: "placeholder-account",
  PLAYGROUND_PROJECT: "playground-site",
  WRAPPER_PROJECT: "wrapper-site",
  VERIFIER_PROJECT: "verifier-site",
  GAME_PROJECT: "game-site",
  SIGNER_PROJECT: "",
};

const directories: string[] = [];
afterEach(() => {
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

const settings = (overrides: Readonly<Record<string, string>> = {}) => {
  const directory = mkdtempSync(join(tmpdir(), "pages-playground-settings-"));
  directories.push(directory);
  const result = runStep(STEP, directory, {
    env: { PATH: process.env["PATH"], ...ENV, ...overrides },
  });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
};

describe("the hosted playground's Pages workflow", () => {
  it("has a build job and a deploy job", () => {
    expect(jobNames(lines)).toEqual(["build", "deploy"]);
  });

  it("builds the one build target that may hold the vectors, with no secret", () => {
    const build = jobText("build");
    expect(build).toContain("- run: pnpm run build:playground");
    expect(secretsIn(build)).toEqual([]);
    expect(build).not.toContain("environment:");
  });

  it("deploys with the Pages credential and project names only, running no repository code", () => {
    const deploy = jobText("deploy");
    expect(deploy).toContain("    environment: pages-stage");
    expect(secretsIn(deploy)).toEqual([
      "secrets.CLOUDFLARE_ACCOUNT_ID",
      "secrets.CLOUDFLARE_API_TOKEN",
      "secrets.PAGES_GAME_PROJECT",
      "secrets.PAGES_PLAYGROUND_PROJECT",
      "secrets.PAGES_SIGNER_PROJECT",
      "secrets.PAGES_VERIFIER_PROJECT",
      "secrets.PAGES_WRAPPER_PROJECT",
    ]);
    expect(deploy).not.toMatch(/\b(?:pnpm (?:run|exec)|tsx|npx)\b/u);
    expect(deploy).toContain('--project-name "$PLAYGROUND_PROJECT"');
    expect(deploy).toContain("--no-bundle");
    expect(deploy).toContain(
      "SITE_DIGEST: ${{ needs.build.outputs.site-digest }}",
    );
  });
});

describe("the hosted playground's settings step", () => {
  it("accepts its own project, with or without a signing page's", () => {
    expect(settings()).toEqual({ status: 0, output: "" });
    expect(settings({ SIGNER_PROJECT: "signer-site" })).toEqual({
      status: 0,
      output: "",
    });
  });

  it.each([
    "CLOUDFLARE_API_TOKEN",
    "CLOUDFLARE_ACCOUNT_ID",
    "PLAYGROUND_PROJECT",
  ])("refuses a missing %s, by name", name => {
    expect(settings({ [name]: "" })).toEqual({
      status: 1,
      output: `::error::The pages-stage environment has no ${name}.\n`,
    });
  });

  it("refuses a name that is not a Pages project name", () => {
    expect(settings({ PLAYGROUND_PROJECT: "Playground_Site" }).status).toBe(1);
  });

  it.each([
    "WRAPPER_PROJECT",
    "VERIFIER_PROJECT",
    "GAME_PROJECT",
    "SIGNER_PROJECT",
  ])("refuses the project of %s, never replacing that site", other => {
    expect(settings({ [other]: "playground-site" })).toEqual({
      status: 1,
      output: `::error::The pages-stage environment's PLAYGROUND_PROJECT and ${other} name the same project.\n`,
    });
  });
});
