// VT-19 (specs/verify-page.md, V-12 item 7, #290): an end the vendored vectors and the
// verify API document do not cover is not recomputed, never a match or a
// mismatch; Coin Flip's own rule is unchanged; glue in
// `fixtures/steps-rounds.ts`.

import { describe, expect, it } from "vitest";

import { action, cashOut } from "./fixtures/signed-lists.ts";
import {
  compared,
  eur,
  list,
  NOT_COVERED,
  play,
  run,
} from "./fixtures/steps-rounds.ts";
import type { RoundEvidence } from "./round-evidence.ts";

describe("an end the sources do not cover is not recomputed", () => {
  const cases: [string, RoundEvidence][] = [
    [
      "a cash-out with no survived pick",
      play([cashOut(1, [])], "won", eur("0", 0n), { steps: [] }),
    ],
    [
      "a cash-out at a time limit",
      play([...list(2), cashOut(3, [0, 1])], "won", eur("21820", 2_182_000n), {
        closeReason: "expired",
      }),
    ],
    [
      "a losing pick at a time limit",
      play(list(2, [0, 0]), "lost", eur("0", 0n), { closeReason: "expired" }),
    ],
    [
      "a list that stops at a surviving pick with no time limit",
      play(list(2), "won", eur("21820", 2_182_000n)),
    ],
  ];

  it.each(cases)(
    "%s: a note and no status comparison, never a mismatch",
    async (_, evidence) => {
      const { seven, verdict } = await run(evidence);
      expect(seven.status).toBe("matches");
      expect(seven.note).toMatch(NOT_COVERED);
      expect(compared(seven, "status")).toBeUndefined();
      expect(verdict).toEqual({
        kind: "not-recomputable",
        reason: "payout-not-recomputed",
      });
    },
  );

  it.each([
    ["no action", []],
    ["an action outside the grammar", [{ ...list(1)[0], action: "spin" }]],
  ] as const)(
    "no signed path (%s): the status is not recomputed",
    async (_name, actions) => {
      const { seven, verdict } = await run(
        play(actions as never, "won", eur("21820", 2_182_000n)),
      );
      expect(seven.note).toMatch(/recomputed over the signed path/u);
      expect(compared(seven, "status")).toBeUndefined();
      expect(verdict).toEqual({
        kind: "not-recomputable",
        reason: "payout-not-recomputed",
      });
    },
  );

  it("a canceled round with no reveals has check 7 not checked, so its payout is not recomputed", async () => {
    const { verdict } = await run(
      play([action(1, "cancel", [], "cancel")], "canceled", undefined, {
        steps: [],
        randomnessProof: undefined,
        fairnessProof: undefined,
      }),
    );
    expect(verdict).toEqual({
      kind: "not-recomputable",
      reason: "payout-not-recomputed",
    });
  });
});

describe("Coin Flip's own rule is unchanged", () => {
  it("a one-step, two-option round reads the pick and Coin Flip's schedule, not the steps rule", async () => {
    const flip = play(
      [action(1, "pick row 0 tile 0", [0])],
      "won",
      eur("19400", 1_940_000n),
      { terms: [{ options: 2, losers: 1, next: [] }], steps: [] },
    );
    const { seven } = await run(flip);
    expect(seven.comparisons.map(c => c.name)).toContain("status");
    expect(seven.note).toBeUndefined();
  });
});
