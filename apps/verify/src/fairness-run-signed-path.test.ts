// VT-17: check 7 reads the signed path when check 10's items 5 to 7 matched, and
// the verify API's replay otherwise (V-23, OQ-SA10). Rounds are built from the
// vendored `kernel/public/v1/derive` `[3, 3, 4]` board with the kernel's
// reference reveals; the signed actions are page-written picks on its terms.
// The replay's losers are compared either way, and a Coin Flip's pick is the
// signed move's, not the replay's.

import { describe, expect, it } from "vitest";

import type { CheckResult } from "./check-result.ts";
import { recomputeFairness } from "./fairness-run.ts";
import { KERNEL, roundOf } from "./fixtures/derive-rounds.ts";
import {
  BLOCK_VALUE,
  SEED,
  vector as vectorByName,
} from "./fixtures/reference-reveals.ts";
import { picks } from "./fixtures/signed-lists.ts";
import { bytesFromHash } from "./hex.ts";
import type { StepEvidence } from "./round-evidence.ts";

const board = roundOf(vectorByName("derive", "derive/board-3-3-4"), SEED);
// The comparisons of the seed and the played steps' losers: the path is what
// these tests are about, not the status and the payout that follow it (#290).
const pathOf = (check: CheckResult) =>
  check.comparisons.filter(
    c => c.name === "seed" || c.name.endsWith(" losers"),
  );
const names = (check: CheckResult): string[] => pathOf(check).map(c => c.name);
const failedNames = (check: CheckResult): string[] =>
  pathOf(check)
    .filter(c => !c.matches)
    .map(c => c.name);
const failedOf = (check: CheckResult): string[] =>
  check.comparisons.filter(c => !c.matches).map(c => c.name);
const outcome = async (
  evidence: Parameters<typeof recomputeFairness>[0],
): Promise<CheckResult> => (await recomputeFairness(evidence, BLOCK_VALUE))[1];

describe("check 7's path, the signed one when items 5 to 7 matched", () => {
  const signed = { ...board, actions: picks([0, 1, 2], [0, 0, 0]) };

  it("compares the signed path's steps, with the replay's losers", async () => {
    const seven = await outcome(signed);
    expect(pathOf(seven).every(c => c.matches)).toBe(true);
    expect(names(seven)).toEqual([
      "seed",
      "step 1 losers",
      "step 2 losers",
      "step 3 losers",
    ]);
  });

  it("derives the steps of the signed path, not the replay's, when they differ", async () => {
    // Two signed picks; the replay's third step is not compared.
    const seven = await outcome({ ...board, actions: picks([0, 1], [0, 0]) });
    expect(names(seven)).toEqual(["seed", "step 1 losers", "step 2 losers"]);
    expect(pathOf(seven).every(c => c.matches)).toBe(true);
  });

  it("falls back to the replay's path with no signed action", async () => {
    expect(names(await outcome(board))).toHaveLength(4);
    expect(names(await outcome({ ...board, actions: [] }))).toHaveLength(4);
  });

  it("falls back to the replay's path when the signed picks leave the terms", async () => {
    // Node 2 is not the first node: item 7 fails, so the replay's three steps
    // are derived, not the one signed step.
    const seven = await outcome({ ...board, actions: picks([2], [0]) });
    expect(names(seven)).toHaveLength(4);
  });

  it("falls back when a text is outside the grammar", async () => {
    const [first] = picks([0], [0]);
    const spin = { ...(first as NonNullable<typeof first>), action: "spin" };
    const seven = await outcome({ ...board, actions: [spin] });
    expect(names(seven)).toHaveLength(4);
  });

  it("a signed step whose replay step is missing fails that step's comparison", async () => {
    const seven = await outcome({
      ...signed,
      steps: board.steps.slice(0, 2),
    });
    expect(seven.status).toBe("mismatch");
    expect(failedNames(seven)).toEqual(["step 3 losers"]);
  });
});

describe("a Coin Flip's pick (V-12 item 7)", () => {
  // The loser Coin Flip's one step (two options, one loser) derives from SEED.
  const [step] = (KERNEL as NonNullable<typeof KERNEL>).stepsDerive(
    bytesFromHash(SEED) as Uint8Array,
    [{ n: 2, k: 1 }],
  );
  const loser = (step as NonNullable<typeof step>).losers[0] as number;
  const replayed: StepEvidence = {
    node: 0,
    optionCount: 2,
    selectedIndex: loser,
    losers: [loser],
  };
  // The round says won, and the replay names the losing option as the pick.
  const flip = {
    ...board,
    status: "won" as const,
    terms: [{ options: 2, losers: 1, next: [] }],
    steps: [replayed],
  };

  it("is the signed move's, not the replay's", async () => {
    const seven = await outcome({
      ...flip,
      actions: picks([0], [1 - loser]),
    });
    expect(failedOf(seven)).not.toContain("status");
  });

  it("is the replay's when no signed path matched", async () => {
    expect(failedOf(await outcome(flip))).toContain("status");
    expect(
      failedOf(await outcome({ ...flip, actions: picks([0], [5]) })),
    ).toContain("status");
  });
});
