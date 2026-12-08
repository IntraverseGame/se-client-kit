// T-30, the fairness chip (W-59, RFC-005 section 3): its words per verdict.
// "Checked" only once the round's seed checks have all passed (the reveal
// checked); a failure ("Not verified") wins and stays, after the round ends
// too. The popover and the chip in the bar are fairness-view.test.ts's.

import { describe, expect, it } from "vitest";

import { chipOf } from "./fairness.ts";
import { CHECKED, HELD } from "./fixtures/screen.ts";
import { snapshotVector } from "./fixtures/vectors.ts";
import type { RoundCheck, SnapshotRead } from "./round-input.ts";
import {
  acceptRead,
  initialState,
  type WrapperState,
} from "./wrapper-state.ts";

const FAILED: RoundCheck = {
  ...HELD,
  verdict: "verification-failed",
};

/** The state after reads of vectors, each with the shell's `check`. */
const after = (
  reads: readonly (readonly [string, RoundCheck?])[],
): WrapperState =>
  reads.reduce<WrapperState>(
    (state, [name, check]) =>
      acceptRead(state, {
        kind: "snapshot",
        snapshot: snapshotVector(name),
        ...(check === undefined ? {} : { check }),
      } as SnapshotRead),
    { ...initialState, blocking: undefined } as unknown as WrapperState,
  );

const kindOf = (state: WrapperState): string | undefined => chipOf(state)?.kind;

describe("the chip's words (T-30, W-59)", () => {
  it("reads How it's checked at idle, and on a round the shell does not hold", () => {
    expect(kindOf(after([["coinflip-idle"]]))).toBe("how");
    expect(kindOf(after([["coinflip-active"]]))).toBe("how");
  });

  it("reads Checking until the reveal is checked", () => {
    expect(kindOf(after([["coinflip-active", HELD]]))).toBe("checking");
  });

  it("reads Checked once the reveal is checked, and after every end", () => {
    for (const name of ["coinflip-won", "coinflip-lost", "coinflip-canceled"]) {
      expect(
        kindOf(
          after([
            ["coinflip-active", HELD],
            [name, CHECKED],
          ]),
        ),
      ).toBe("checked");
    }
  });

  it("reads How it's checked, not Checking, on a player-seed round refused or ended with no reveal", () => {
    const seeded = {
      ruleSet: "player-seed",
      kind: "config",
      revealChecked: false,
    } as const;
    const check = (more: object) =>
      kindOf(
        after([
          [
            "coinflip-canceled",
            {
              ...HELD,
              verdict: "checking",
              seeded: { ...seeded, ...more },
            } as never,
          ],
        ]),
      );
    expect(check({ stage: "refused" })).toBe("how");
    expect(
      check({
        stage: "started",
        seed: { typed: "", fresh: `0x${"01".repeat(32)}` },
      }),
    ).toBe("how");
    expect(check({ stage: "started" })).toBe("checking");
  });
});

describe("a failure wins and stays (T-30)", () => {
  it("reads Not verified on a failed round, and after it ends", () => {
    for (const name of ["coinflip-active", "coinflip-won", "coinflip-lost"]) {
      expect(
        kindOf(
          after([
            ["coinflip-active", FAILED],
            [name, FAILED],
          ]),
        ),
      ).toBe("not-verified");
    }
  });
});
