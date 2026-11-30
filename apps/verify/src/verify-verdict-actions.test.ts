// VT-17, the verdict with check 10 (V-6 to V-8, V-23, OQ-SA12): a config round
// reaches V-6 only when check 10 matches; an ended round whose check 10 is not
// checked is V-8's `actions-not-checked`, after not ended, unknown kernel,
// voided, and refused, and before `payout-not-recomputed`; a mismatch is V-7's.

import { describe, expect, it } from "vitest";

import { type CheckId, type CheckResult, notChecked } from "./check-result.ts";
import { at, evidenceOf, validSnapshot } from "./fixtures/rounds.ts";
import { verdictOf } from "./verify-round.ts";

const ALL: readonly CheckId[] = [1, 2, 3, 4, 5, 6, 7, 10];
const ok = (id: CheckId): CheckResult => ({
  id,
  title: `check ${String(id)}`,
  status: "matches",
  comparisons: [],
});
const checking = (status: CheckResult["status"]): CheckResult => ({
  ...ok(10),
  status,
});
const checksWith = (
  change: Partial<Record<CheckId, CheckResult>>,
): CheckResult[] => ALL.map(id => change[id] ?? ok(id));

/** A round with the ready evidence (`coinflip-active-ready-hash`), as `status`. */
const round = (status: string): Record<string, unknown> => {
  const snapshot = validSnapshot("coinflip-active-ready-hash");
  snapshot["status"] = status;
  return snapshot;
};

describe("verdictOf with check 10 (V-8, V-23)", () => {
  const reason = { kind: "not-recomputable", reason: "actions-not-checked" };

  it("a check 10 that is not checked is never V-6: actions-not-checked", async () => {
    const evidence = await evidenceOf(round("canceled"));
    expect(
      verdictOf(evidence, checksWith({ 10: checking("not-checked") })),
    ).toEqual(reason);
  });

  it("a check 10 that mismatches is V-7's, naming it", async () => {
    const evidence = await evidenceOf(round("canceled"));
    expect(
      verdictOf(evidence, checksWith({ 10: checking("mismatch") })),
    ).toEqual({ kind: "mismatch", failed: [10] });
  });

  it("a round whose check 10 is missing is actions-not-checked", async () => {
    const evidence = await evidenceOf(round("canceled"));
    expect(verdictOf(evidence, checksWith({}).slice(0, 7))).toEqual(reason);
  });

  it("actions-not-checked comes before payout-not-recomputed", async () => {
    const snapshot = round("won");
    at(snapshot, "config")["steps"] = [
      { index: 0, optionCount: 3, multiplier: 1.5 },
    ];
    const evidence = await evidenceOf(snapshot);
    expect(
      verdictOf(evidence, checksWith({ 10: checking("not-checked") })),
    ).toEqual(reason);
    expect(verdictOf(evidence, checksWith({}))).toEqual({
      kind: "not-recomputable",
      reason: "payout-not-recomputed",
    });
  });

  it("comes after not ended, unknown kernel, voided, and refused", async () => {
    const unchecked = checksWith({ 10: checking("not-checked") });
    const active = await evidenceOf(round("active"));
    expect(verdictOf(active, unchecked)).toEqual({
      kind: "not-recomputable",
      reason: "not-ended",
    });
    const snapshot = round("won");
    snapshot["kernelVersion"] = 2;
    expect(verdictOf(await evidenceOf(snapshot), unchecked)).toEqual({
      kind: "not-recomputable",
      reason: "unknown-kernel",
    });
    const idle = await evidenceOf(round("idle"));
    for (const closure of ["voided", "refused"] as const) {
      expect(verdictOf({ ...idle, closure }, unchecked)).toEqual({
        kind: "not-recomputable",
        reason: closure,
      });
    }
  });

  it("a Coin Flip whose check 5 or 7 did not run is payout-not-recomputed once check 10 matched", async () => {
    const evidence = await evidenceOf(round("won"));
    expect(verdictOf(evidence, checksWith({ 7: notChecked(7, "n") }))).toEqual({
      kind: "not-recomputable",
      reason: "payout-not-recomputed",
    });
  });
});
