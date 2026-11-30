import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { report } from "./contracts-drift-report.ts";
import { type Fetch, runDrift } from "./contracts-drift-run.ts";
import { readLock } from "./contracts-lock.ts";
import {
  DOCUMENT,
  fetchOf,
  hex,
  manifestOf,
  noSleep,
  text,
} from "./fixtures/contracts-drift.ts";

const ORIGIN = "https://staging-api.example.test";
const env = { CONTRACTS_ORIGIN_STAGING: ORIGIN };
const run = async (files: Record<string, string> | string) =>
  report(
    await runDrift(
      [DOCUMENT],
      env,
      fetchOf({
        [ORIGIN]: typeof files === "string" ? files : manifestOf(files),
      }),
      noSleep,
    ),
  );

describe("report", () => {
  it("skips an unset origin with a notice and does not fail", async () => {
    const out = report(await runDrift([DOCUMENT], {}, fetchOf({}), noSleep));
    expect(out.failed).toBe(false);
    expect(out.annotations).toEqual([
      "::notice::staging: skipped, CONTRACTS_ORIGIN_STAGING is not set",
      "::notice::production: skipped, CONTRACTS_ORIGIN_PRODUCTION is not set",
    ]);
  });

  it("passes with a warning, one annotation per kind", async () => {
    const out = await run({ [DOCUMENT.sourceName]: hex("9") });
    expect(out.failed).toBe(false);
    expect(out.annotations).toContain(
      "::warning::staging: 1 drift-document; see the job summary and the run log",
    );
  });

  it("fails on a failure finding", async () => {
    const out = await run({});
    expect(out.failed).toBe(true);
    expect(out.annotations[0]).toMatch(/^::error::staging: 1 missing/u);
  });

  it("fails on an unreadable manifest without quoting it", async () => {
    const out = await run("::error::boom [secret]");
    expect(out.failed).toBe(true);
    expect(JSON.stringify(out)).not.toContain("boom");
  });

  it("never prints an origin, writes names as code spans, and marks a cut list", async () => {
    const names = Object.fromEntries(
      Array.from({ length: 120 }, (_, i) => [
        `www.example.com/${String(i)}`,
        hex("a"),
      ]),
    );
    const out = await run({ [DOCUMENT.sourceName]: DOCUMENT.sha256, ...names });
    expect(JSON.stringify(out)).not.toContain("example.test");
    expect(
      out.log.filter(line => line.startsWith("staging: not-vendored ")),
    ).toHaveLength(120);
    expect(out.summary).toContain("| not-vendored | `www.example.com/0` |");
    expect(out.summary).toContain("The list is incomplete: 20 more findings");
    expect(out.failed).toBe(false);
  });

  it("writes nothing to the lock", async () => {
    const packageDir = join(import.meta.dirname, "..", "packages", "contracts");
    const file = join(packageDir, "contracts.lock.json");
    const digest = (): string =>
      createHash("sha256").update(readFileSync(file)).digest("hex");
    const before = digest();
    await runDrift(
      readLock(packageDir).entries,
      env,
      fetchOf({ [ORIGIN]: manifestOf({}) }),
      noSleep,
    );
    expect(digest()).toBe(before);
  });
});

describe("an origin never reaches the output", () => {
  const HOST = "internal-host.example.test";
  const ORIGIN_URL = `https://${HOST}`;
  const cases: [string, Fetch][] = [
    [
      "a network error whose message holds the URL",
      url => Promise.reject(new TypeError(`fetch failed: ${url}`)),
    ],
    [
      "a timeout whose message holds the URL",
      url => Promise.reject(new DOMException(`${url} slow`, "TimeoutError")),
    ],
    [
      "a redirect error that names the URL",
      url => Promise.reject(new Error(`redirect to ${url}/login`)),
    ],
    ["a 404", () => Promise.resolve(text("", 404))],
    ["a 503", () => Promise.resolve(text(`${ORIGIN_URL} down`, 503))],
    [
      "a body that is not JSON and holds the URL",
      () => Promise.resolve(text(ORIGIN_URL)),
    ],
    [
      "a manifest of another version, with the URL in a member",
      () =>
        Promise.resolve(
          text(JSON.stringify({ manifestVersion: 2, url: ORIGIN_URL })),
        ),
    ],
    [
      "a body over 1 MiB",
      () =>
        Promise.resolve(
          new Response(new Blob([new Uint8Array(1024 * 1024 + 1)]).stream()),
        ),
    ],
    [
      "a manifest with a finding",
      () =>
        Promise.resolve(text(manifestOf({ [DOCUMENT.sourceName]: hex("9") }))),
    ],
  ];

  it.each(cases)("%s", async (_label, fetchImpl) => {
    const out = report(
      await runDrift(
        [DOCUMENT],
        { CONTRACTS_ORIGIN_STAGING: ORIGIN_URL },
        fetchImpl,
        noSleep,
      ),
    );
    expect(JSON.stringify(out)).not.toContain(HOST);
  });

  it("does not print a refused origin either", async () => {
    const out = report(
      await runDrift(
        [DOCUMENT],
        { CONTRACTS_ORIGIN_STAGING: `${ORIGIN_URL}/path` },
        fetchOf({}),
        noSleep,
      ),
    );
    expect(out.failed).toBe(true);
    expect(JSON.stringify(out)).not.toContain(HOST);
  });
});

describe("the workflow", () => {
  const root = join(import.meta.dirname, "..");
  const workflow = readFileSync(
    join(root, ".github", "workflows", "contracts-drift.yml"),
    "utf8",
  )
    .split("\n")
    .filter(line => !line.trimStart().startsWith("#"))
    .join("\n");

  it("runs on a schedule and on demand only, read-only, with the origins as secrets", () => {
    expect(workflow).toMatch(
      /^on:\n {2}schedule:[\s\S]*\n {2}workflow_dispatch:\n/mu,
    );
    expect(workflow).not.toMatch(/pull_request|push:|vars\./u);
    expect(workflow).toContain("permissions: {}");
    expect(workflow).toContain("contents: read");
    expect(workflow).toContain("persist-credentials: false");
    expect(workflow).toContain("secrets.CONTRACTS_ORIGIN_STAGING");
    expect(workflow).toContain("secrets.CONTRACTS_ORIGIN_PRODUCTION");
    // A secret is read into the one step's environment, nowhere else.
    const lines = workflow
      .split("\n")
      .filter(line => line.includes("secrets."));
    expect(lines).toHaveLength(2);
    for (const line of lines)
      expect(line).toMatch(
        /\$\{\{ secrets\.CONTRACTS_ORIGIN_(STAGING|PRODUCTION) \}\}\s*$/u,
      );
  });

  it("is not part of `pnpm check`, which stays offline", () => {
    const check = readFileSync(join(root, "package.json"), "utf8");
    expect(check).not.toMatch(/"check": \{\s*"dependencies": \[[^\]]*drift/u);
    expect(
      readFileSync(join(root, ".github", "workflows", "ci.yml"), "utf8"),
    ).not.toContain("contracts:drift");
  });
});
