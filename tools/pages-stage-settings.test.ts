import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { runStep } from "./fixtures/workflow-step.ts";
import { stepRun, workflow } from "./release-workflow-lines.ts";

// The staging deploy's "Require the Pages settings" step
// (.github/workflows/pages.yml; ADR-008, amendment note of 2026-11-30), run as
// Actions runs it (tools/fixtures/workflow-step.ts): the four Pages project
// names are secrets of `pages-stage`, as production's are of `pages-prod`
// (a project name is its `<name>.pages.dev` label, so a name written in this
// repository would give a site's origin away). The step fails first, by name,
// when one is missing, checks each is a Pages project name, and refuses two
// sites on one project; it prints no value. The names here are placeholders.

const STEP = stepRun(
  "deploy-stage",
  "Require the Pages settings",
  workflow("pages.yml"),
);

const TOKEN = "placeholder-token-value";
const ENV = {
  CLOUDFLARE_API_TOKEN: TOKEN,
  CLOUDFLARE_ACCOUNT_ID: "placeholder-account",
  WRAPPER_PROJECT: "wrapper-site",
  VERIFIER_PROJECT: "verifier-site",
  GAME_PROJECT: "game-site",
  SIGNER_PROJECT: "signer-site",
  PAGES_CONFIG_KEY: "0123456789abcdef".repeat(4),
};
const PROJECTS = [
  "WRAPPER_PROJECT",
  "VERIFIER_PROJECT",
  "GAME_PROJECT",
  "SIGNER_PROJECT",
] as const;
const DIGEST = `sha256:${"a".repeat(64)}`;

const directories: string[] = [];
afterEach(() => {
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

const settings = (overrides: Readonly<Record<string, string>> = {}) => {
  const directory = mkdtempSync(join(tmpdir(), "pages-stage-settings-"));
  directories.push(directory);
  const result = runStep(STEP, directory, {
    env: { PATH: process.env["PATH"], ...ENV, ...overrides },
  });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
};

describe("staging's settings step", () => {
  it("accepts the four project names, with or without a signing page", () => {
    expect(settings({ SIGNER_PROJECT: "" })).toEqual({ status: 0, output: "" });
    expect(settings({ SIGNER_CONFIG_DIGEST: DIGEST })).toEqual({
      status: 0,
      output: "",
    });
  });

  it.each([
    "CLOUDFLARE_API_TOKEN",
    "CLOUDFLARE_ACCOUNT_ID",
    "WRAPPER_PROJECT",
    "VERIFIER_PROJECT",
    "GAME_PROJECT",
    "PAGES_CONFIG_KEY",
  ])("refuses a missing %s, by name", name => {
    expect(settings({ [name]: "" })).toEqual({
      status: 1,
      output: `::error::The pages-stage environment has no ${name} (runbook/client-kit-release.md, Deploy to Cloudflare Pages).\n`,
    });
  });

  it("requires the signing page's project only when its configuration document was written", () => {
    expect(
      settings({ SIGNER_PROJECT: "", SIGNER_CONFIG_DIGEST: DIGEST }),
    ).toEqual({
      status: 1,
      output:
        "::error::The pages-stage environment has no SIGNER_PROJECT, and its configuration names a signing page (runbook/client-kit-release.md, Turning on the wallet delegation).\n",
    });
  });

  it.each(PROJECTS)("accepts a name at the 63-character limit for %s", name => {
    expect(settings({ [name]: "a".repeat(63) }).status).toBe(0);
  });

  const BAD_NAMES: readonly (readonly [string, string])[] = [
    ["an uppercase letter", "Site-name"],
    ["an underscore", "site_name"],
    ["a leading dash", "-site"],
    ["a trailing dash", "site-"],
    ["a dot", "site.name"],
    ["64 characters", "x".repeat(64)],
  ];
  it.each(
    PROJECTS.flatMap(name =>
      BAD_NAMES.map(([what, value]) => [name, what, value] as const),
    ),
  )("refuses %s with %s, never printing it", (name, _what, value) => {
    const result = settings({ [name]: value });
    expect(result.status).toBe(1);
    expect(result.output).toBe(
      `::error::The pages-stage environment's ${name} is not a Pages project name (lowercase letters, digits, and inner dashes, at most 63 characters).\n`,
    );
  });

  // Each pair once, in the order the step names it (alphabetical).
  it.each([
    ["GAME_PROJECT", "SIGNER_PROJECT"],
    ["GAME_PROJECT", "VERIFIER_PROJECT"],
    ["GAME_PROJECT", "WRAPPER_PROJECT"],
    ["SIGNER_PROJECT", "VERIFIER_PROJECT"],
    ["SIGNER_PROJECT", "WRAPPER_PROJECT"],
    ["VERIFIER_PROJECT", "WRAPPER_PROJECT"],
  ] as const)("refuses %s and %s on one project", (first, second) => {
    expect(settings({ [second]: ENV[first] })).toEqual({
      status: 1,
      output: `::error::The pages-stage environment's ${first} and ${second} name the same project.\n`,
    });
  });

  it("names every problem at once, and never prints a value", () => {
    const result = settings({
      CLOUDFLARE_ACCOUNT_ID: "",
      GAME_PROJECT: "Bad_Name",
      PAGES_CONFIG_KEY: "",
    });
    expect(result.status).toBe(1);
    expect(result.output.split("\n").filter(line => line !== "")).toHaveLength(
      3,
    );
    for (const value of [TOKEN, "Bad_Name", ENV.WRAPPER_PROJECT]) {
      expect(result.output).not.toContain(value);
    }
  });
});
