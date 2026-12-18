// The CI workflow (.github/workflows/ci.yml): the Wrapper's size budget in the
// build job, the game SDK's browser runs in one job (RFC-013 D13), and WebKit
// on macOS (D2); and the nightly engine measurement (e2e-measure.yml, D2,
// D13), the only place besides that job where the T-95 suites run.

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { workflow } from "./release-workflow-lines.ts";
import {
  blockEnd,
  jobRange,
  keyLine,
  keyLines,
  scalarAt,
  stepRanges,
} from "./workflow-text.ts";

/** Every `run:` of job `name` in `lines`, in order. */
const runsOf = (lines: ReturnType<typeof workflow>, name: string): string[] =>
  stepRanges(lines, jobRange(lines, name)).flatMap(([from, to]) =>
    keyLines(lines, from, to, 8, "run").map(index => scalarAt(lines, index)),
  );

describe("the CI workflow", () => {
  it("holds the Wrapper to its size budget in the build job", () => {
    const ci = workflow("ci.yml");
    const build = jobRange(ci, "build");
    const runs = stepRanges(ci, build).flatMap(([from, to]) =>
      keyLines(ci, from, to, 8, "run").map(index => scalarAt(ci, index)),
    );
    expect(runs).toContain("pnpm run check:size-budget");
  });

  it("runs the game SDK's examples in one required job, after one browser install, with no walkthrough on a pull request", () => {
    const ci = workflow("ci.yml");
    const runs = runsOf(ci, "sdk-e2e");
    expect(runs.filter(run => run.includes("playwright install"))).toHaveLength(
      1,
    );
    expect(runs.at(-1)).toBe("pnpm run test:examples");
    expect(
      ci.map(line => line.raw).filter(raw => raw.includes("test:walkthrough")),
    ).toEqual([]);
    const needs = ci.slice(...jobRange(ci, "ci-ok")).map(line => line.raw);
    expect(needs).toContain("      - sdk-e2e");
    expect(needs).not.toContain("      - examples");
  });

  it("runs the measurement and the T-96 specs on WebKit on macOS, on every change, required by ci-ok", () => {
    const ci = workflow("ci.yml");
    const [start, end] = jobRange(ci, "e2e-webkit-macos");
    expect(scalarAt(ci, keyLine(ci, start, end, 4, "runs-on"))).toMatch(
      /^macos-/u,
    );
    const env = keyLine(ci, start, end, 4, "env");
    expect(scalarAt(ci, keyLine(ci, env, end, 6, "SE_E2E_PROJECT"))).toBe(
      "webkit",
    );
    expect(runsOf(ci, "e2e-webkit-macos").at(-1)).toBe(
      "pnpm run test:e2e:measure",
    );
    // It alone runs WebKit's press consumer (`navigator.share`).
    const needs = ci.slice(...jobRange(ci, "ci-ok")).map(line => line.raw);
    expect(needs).toContain("      - e2e-webkit-macos");
  });
});

type Lines = ReturnType<typeof workflow>;

/** The trigger names under `on:`, in order. */
const triggersOf = (lines: Lines): string[] => {
  const on = keyLine(lines, 0, lines.length, 0, "on");
  return lines
    .slice(on + 1, blockEnd(lines, on))
    .filter(line => line.indent === 2)
    .map(line => line.text.replace(/:.*$/u, ""));
};

/** Each `include` row of the matrix as `name os project install channel`. */
const matrixRows = (lines: Lines): string[] => {
  const include = keyLine(lines, 0, lines.length, 8, "include");
  const body = lines.slice(include + 1, blockEnd(lines, include));
  const starts = body.flatMap((line, index) => (line.item ? [index] : []));
  return starts.map((start, row) =>
    body
      .slice(start, starts[row + 1])
      .map(line => line.text.replace(/^\w+: /u, "").replaceAll('"', ""))
      .join(" ")
      .trim(),
  );
};

/** The e2e package's wireit scripts, by name. */
const e2eScripts = (): Record<string, { command?: string }> =>
  (
    JSON.parse(
      readFileSync(
        join(import.meta.dirname, "..", "e2e", "package.json"),
        "utf8",
      ),
    ) as { wireit: Record<string, { command?: string }> }
  ).wireit;

/** The e2e package's wireit scripts whose command sets `SE_E2E_MEASURE=1`. */
const measuringScripts = (): string[] =>
  Object.entries(e2eScripts())
    .filter(([, script]) => script.command?.includes("SE_E2E_MEASURE=1"))
    .map(([name]) => name);

/** The spec filters the measurement's Playwright run names, after its project. */
const measuredSpecs = (): string[] =>
  (e2eScripts()["measure"]?.command ?? "")
    .split(" playwright test ")[1]
    ?.split(" ")
    .slice(1) ?? [];

describe("the nightly measurement", () => {
  const measure = workflow("e2e-measure.yml");

  it("runs on a schedule or by hand, never on a pull request or a push", () => {
    expect(triggersOf(measure)).toEqual(["schedule", "workflow_dispatch"]);
  });

  it("measures Playwright's three builds, WebKit on macOS, and Chrome Beta", () => {
    expect(matrixRows(measure)).toEqual([
      "chromium ubuntu-latest chromium chromium",
      "firefox ubuntu-latest firefox firefox",
      "webkit ubuntu-latest webkit webkit",
      "webkit-macos macos-15 webkit webkit",
      "chrome-beta ubuntu-latest chromium chrome-beta chrome-beta",
    ]);
    expect(runsOf(measure, "measure").at(-1)).toBe("pnpm run test:e2e:measure");
  });

  it("is the only script that runs the T-95 suites", () => {
    expect(measuringScripts()).toEqual(["measure"]);
  });

  it("runs the walkthrough nightly, after its own browser install", () => {
    const runs = runsOf(measure, "walkthrough");
    expect(runs.filter(run => run.includes("playwright install"))).toHaveLength(
      1,
    );
    expect(runs.at(-1)).toBe("pnpm run test:walkthrough");
  });

  it("runs the T-95 and T-96 specs only, not the older specs (focus-from-frame fails after a Tab in macOS WebKit)", () => {
    expect(measuredSpecs()).toEqual(["t95-", "t96-"]);
  });
});
