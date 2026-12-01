import { describe, expect, it } from "vitest";

import { prod, stepEnv, stepRun, workflow } from "./release-workflow-lines.ts";
import { jobRange, keyLines } from "./workflow-text.ts";

// What the Pages workflows read from secrets and how the configuration
// documents travel between jobs (.github/workflows/pages.yml and
// pages-prod.yml; ADR-008 and ADR-009, amendment notes of 2026-11-30): the four
// staging project names are secrets of `pages-stage` (a project name is its
// `<name>.pages.dev` label, so a name written here would give a site's origin
// away), and the configuration jobs hand the documents on as encrypted
// artifacts, never plain ones (an Actions artifact of this public repository
// can be downloaded by anyone), which the deploy jobs check and decrypt with
// the environment's `PAGES_CONFIG_KEY`. The scripts run in
// tools/pages-stage-settings.test.ts, tools/pages-config-encrypt.test.ts, and
// tools/pages-config-decrypt.test.ts.

const staging = workflow("pages.yml");
const CONFIG = "Build and validate the configuration documents";
const DECRYPT = "Check and decrypt the configuration documents";

describe("staging's project names", () => {
  it("are secrets, read in the settings and deploy steps only, and no name or hostname is written", () => {
    const projects = [
      "WRAPPER_PROJECT: ${{ secrets.PAGES_WRAPPER_PROJECT }}",
      "VERIFIER_PROJECT: ${{ secrets.PAGES_VERIFIER_PROJECT }}",
      "GAME_PROJECT: ${{ secrets.PAGES_GAME_PROJECT }}",
      "SIGNER_PROJECT: ${{ secrets.PAGES_SIGNER_PROJECT }}",
    ];
    for (const step of ["Require the Pages settings", "Deploy to Pages"]) {
      expect(stepEnv("deploy-stage", step, staging)).toEqual(
        expect.arrayContaining(projects),
      );
    }
    for (const project of projects) {
      expect(staging.filter(line => line.text === project)).toHaveLength(2);
    }
    const [from, to] = jobRange(staging, "deploy-stage");
    expect(keyLines(staging, from, to, 4, "env")).toEqual([]);
    for (const line of staging.filter(entry => !entry.text.startsWith("#"))) {
      expect(line.text).not.toMatch(
        /\bse-(?:wrapper|verifier|games|signer)-|pages\.dev/u,
      );
    }
  });
});

describe("the configuration hand-off", () => {
  it("is encrypted: the encrypted files are uploaded and downloaded, never the documents", () => {
    for (const lines of [prod, staging]) {
      // A key and its value may be on two lines (folded by the formatter).
      const names = [
        ...lines
          .map(line => line.text)
          .join("\n")
          .matchAll(/^(?:name|path):\s*([^\n]*environment-config[^\n]*)$/gmu),
      ].map(match => match[1]);
      expect(names).toHaveLength(6);
      for (const name of names) {
        expect(name).toMatch(/environment-config\.json\.enc$/u);
      }
    }
  });

  it("has staging's configuration job encrypt with the environment's key, and output the digests of the encrypted files", () => {
    const config = stepRun("config-stage", CONFIG, staging);
    expect(config).toContain("-pass env:PAGES_CONFIG_KEY");
    expect(config).toContain('sha256sum "${document}.enc"');
    expect(
      staging.filter(line => line.text.includes("secrets.PAGES_CONFIG_KEY")),
    ).toHaveLength(3);
  });

  it("has staging's deploy job check each digest and decrypt with the same key, running no repository script", () => {
    const decrypt = stepRun("deploy-stage", DECRYPT, staging);
    for (const site of ["wrapper", "verifier"]) {
      expect(decrypt).toContain(
        `"${site}:$${site.toUpperCase()}_CONFIG_DIGEST"`,
      );
    }
    expect(decrypt).toContain('"signer:${SIGNER_CONFIG_DIGEST:-}"');
    expect(decrypt).toContain("-pass env:PAGES_CONFIG_KEY");
    expect(decrypt).not.toMatch(/\b(?:pnpm|npm|npx|tsx|tsc|node)\b|tools\//u);
  });

  it("has production's deploy job run staging's decryption script, on its own configuration job's digests", () => {
    expect(stepRun("deploy-prod", DECRYPT, prod)).toBe(
      stepRun("deploy-stage", DECRYPT, staging),
    );
    expect(stepEnv("deploy-prod", DECRYPT, prod)).toEqual([
      "PAGES_CONFIG_KEY: ${{ secrets.PAGES_CONFIG_KEY }}",
      "WRAPPER_CONFIG_DIGEST:",
      "${{ needs.config-prod.outputs.wrapper-config-digest }}",
      "VERIFIER_CONFIG_DIGEST:",
      "${{ needs.config-prod.outputs.verifier-config-digest }}",
      "SIGNER_CONFIG_DIGEST:",
      "${{ needs.config-prod.outputs.signer-config-digest }}",
    ]);
  });
});
