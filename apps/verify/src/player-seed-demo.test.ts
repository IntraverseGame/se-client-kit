// @vitest-environment jsdom
// V-41: a demo round (Fun Mode, ADR-021, ADR-076) is read under the demo signer
// and the demo domain derived from it, never the registry pins; it has no
// contract record, so check 20 is not run and does not qualify the match, and
// the summary says it is a demo round.

import { describe, expect, it } from "vitest";

import { DEMO_KEY, demoDomain } from "./fixtures/player-seed-case.ts";
import { seedConfig } from "./fixtures/player-seed-config.ts";
import { seededBookBody } from "./fixtures/player-seed-round.ts";
import { check, failing, run, statuses } from "./fixtures/player-seed-run.ts";
import { mount } from "./fixtures/render.ts";
import { MESSAGES as M } from "./messages.ts";

const DEMO_SIGNER = DEMO_KEY.address.toLowerCase();
const signing = { domain: demoDomain, key: DEMO_KEY } as const;

const demoBody = (demo = true) =>
  seededBookBody(body => {
    if (demo) body["demo"] = true;
  }, signing);

/** The page's configuration, with the record endpoint of the real pins set. */
const config = (overrides: Readonly<Record<string, unknown>> = {}) =>
  seedConfig({ demoSigner: DEMO_SIGNER, ...overrides });

describe("a demo round (V-41)", () => {
  it("is read under the demo signer and domain, and check 20 is not run", async () => {
    const report = await run(await demoBody(), { config: config() });
    expect(statuses(report).slice(0, 2)).toEqual(["1:matches", "12:matches"]);
    expect(check(report, 20)).toMatchObject({
      status: "not-checked",
      note: "Demo round, not recorded on chain",
    });
    // Check 20 does not qualify the match: only what the link would add.
    expect(report.verdict).toEqual({ kind: "matches", unrun: [14, 19] });
  });

  it("is refused with no demoSigner pinned: the real pins do not hold it", async () => {
    const report = await run(await demoBody(), {
      config: seedConfig({ recordEndpoint: undefined }),
    });
    expect(report.verdict.kind).toBe("mismatch");
    expect(failing(report, 12).length).toBeGreaterThan(0);
  });

  it("is refused when the engine does not say demo: the registry pins do not hold it", async () => {
    const report = await run(await demoBody(false), { config: config() });
    expect(report.verdict.kind).toBe("mismatch");
  });

  it("is refused when a demo round was signed by the real key", async () => {
    const report = await run(
      await seededBookBody(body => {
        body["demo"] = true;
      }),
      { config: config() },
    );
    expect(report.verdict.kind).toBe("mismatch");
  });

  it("says in the summary that the round is a demo", async () => {
    const report = await run(await demoBody(), { config: config() });
    const ui = mount();
    ui.show({ kind: "report", report });
    expect(ui.text()).toContain(M["round.demo"]);
  });
});

const marked = () =>
  seededBookBody(body => {
    body["demo"] = true;
  });

describe("a real-signed round marked demo (the flag is not signed)", () => {
  it("is refused with no demoSigner pinned, never a match", async () => {
    const report = await run(await marked(), {
      config: seedConfig({ recordEndpoint: undefined }),
    });
    expect(report.verdict.kind).not.toBe("matches");
    expect(failing(report, 12).length).toBeGreaterThan(0);
  });

  it("is refused with a demoSigner pinned", async () => {
    const report = await run(await marked(), { config: config() });
    expect(report.verdict.kind).not.toBe("matches");
  });
});
