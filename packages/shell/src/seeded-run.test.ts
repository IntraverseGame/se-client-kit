// W-88, RFC-011 section B: `runStart`'s backstop. The round's `proceed` already
// gives a round up when a check of the page failed; this check, right before
// signing, holds even if that one is bypassed: nothing is signed, and the round
// is given up so it never stays in flight. Through a session the two checks run
// in one synchronous turn, so the backstop is driven here directly.

import { describe, expect, it } from "vitest";

import type { SeededCore } from "./seeded-core.ts";
import { runStart } from "./seeded-run.ts";

/** A core whose commitment passed W-84 and whose page has failed a check. */
const haltedCore = (signed: string[]): SeededCore =>
  ({
    stage: "starting",
    commitment: {
      deadline: Number.MAX_SAFE_INTEGER,
      digest: "0x01",
      domain: {},
      message: { round: "0x02" },
    },
    options: {
      clock: { now: () => 0 },
      seed: { fresh: "0x03", typedHex: "0x" },
      halted: () => true,
      session: {
        signSeedStart: () => {
          signed.push("signed");
          throw new Error("never signed after a failed check");
        },
      },
    },
  }) as unknown as SeededCore;

describe("runStart's backstop (W-88)", () => {
  it("signs nothing after a failed check of the page, and gives the round up", async () => {
    const signed: string[] = [];
    const gaveUp: true[] = [];
    await runStart(haltedCore(signed), {
      refresh: () => Promise.resolve(),
      stopped: () => {
        throw new Error("not stopped: given up");
      },
      resulted: () => {
        throw new Error("no result");
      },
      gaveUp: () => {
        gaveUp.push(true);
      },
      noResult: () => {
        throw new Error("no receipt");
      },
      expired: () => Promise.reject(new Error("no deadline")),
    });
    expect(signed).toEqual([]);
    expect(gaveUp).toEqual([true]);
  });
});
