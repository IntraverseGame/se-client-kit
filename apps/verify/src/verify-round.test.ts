// VT-1b and the verdict (V-6 to V-8, V-12a): the verdict from the checks, and
// the checks of V-12 run end to end over vector rounds, whose check 6 takes the
// block value stored with the round and does not read the chain.

import { describe, expect, it } from "vitest";

import { type CheckId, type CheckResult, notChecked } from "./check-result.ts";
import {
  at,
  configFor,
  evidenceOf,
  ROUND_ID,
  signatureVector,
  validSnapshot,
  withBlockValue,
} from "./fixtures/rounds.ts";
import { MESSAGES as M } from "./messages.ts";
import type { RoundReport } from "./round-report.ts";
import { verdictOf, verifyRound } from "./verify-round.ts";

const HASH_A = `0x${"ab".repeat(32)}`;
const HASH_B = `0x${"cd".repeat(32)}`;
const pinned = signatureVector("create-round-auth-accept").pinned;
const config = configFor(pinned);

const ok = (id: CheckId): CheckResult => ({
  id,
  title: `check ${String(id)}`,
  status: "matches",
  comparisons: [],
});
const failed = (id: CheckId): CheckResult => ({
  ...ok(id),
  status: "mismatch",
});
const ALL: readonly CheckId[] = [1, 2, 3, 4, 5, 6, 7, 10];
const checksWith = (
  change: Partial<Record<CheckId, CheckResult>>,
): CheckResult[] => ALL.map(id => change[id] ?? ok(id));

/** A round with the ready evidence (`coinflip-active-ready-hash`), as `status`. */
const round = (status: string): Record<string, unknown> => {
  const snapshot = validSnapshot("coinflip-active-ready-hash");
  snapshot["status"] = status;
  return snapshot;
};

/** Runs a round whose stored block value is `blockValue` (`null`: it has none). */
const run = async (
  snapshot: unknown,
  blockValue: string | null = HASH_A,
): Promise<RoundReport> => {
  const evidence = await evidenceOf(snapshot);
  return verifyRound(
    config,
    blockValue === null || evidence.randomnessProof === undefined
      ? evidence
      : withBlockValue(evidence, blockValue),
    ROUND_ID,
  );
};

/**
 * A canceled vector round whose signed entropy chain is `chainId`, at
 * `blockNumber`.
 */
const onChain = async (chainId: number, blockNumber: bigint) => {
  const evidence = await evidenceOf(round("canceled"));
  const { createRoundAuth, randomnessProof } = evidence;
  if (createRoundAuth === undefined || randomnessProof === undefined) {
    throw new TypeError("the vector round carries its proofs");
  }
  return {
    ...evidence,
    createRoundAuth: { ...createRoundAuth, entropyChainId: chainId },
    randomnessProof: { ...randomnessProof, blockNumber },
  };
};

const statusOf = (report: RoundReport, id: CheckId): string | undefined =>
  report.checks.find(c => c.id === id)?.status;

describe("verdictOf", () => {
  it("lists every failed check, in order", async () => {
    const evidence = await evidenceOf(round("won"));
    const verdict = verdictOf(
      evidence,
      checksWith({ 7: failed(7), 2: failed(2) }),
    );
    expect(verdict).toEqual({ kind: "mismatch", failed: [2, 7] });
  });

  it("qualifies a match by check 6, which took the stored block value as given", async () => {
    const evidence = await evidenceOf(round("canceled"));
    expect(
      verdictOf(evidence, checksWith({ 6: notChecked(6, "stored") })),
    ).toEqual({ kind: "matches", unrun: [6] });
  });

  it("is not recomputable for a kernel version the page does not know", async () => {
    const snapshot = round("won");
    snapshot["kernelVersion"] = 2;
    const evidence = await evidenceOf(snapshot);
    expect(verdictOf(evidence, checksWith({}))).toEqual({
      kind: "not-recomputable",
      reason: "unknown-kernel",
    });
  });

  it("is not recomputable for a round that has not ended", async () => {
    const evidence = await evidenceOf(round("active"));
    expect(verdictOf(evidence, checksWith({}))).toEqual({
      kind: "not-recomputable",
      reason: "not-ended",
    });
  });

  it("is not recomputable, never matching, for a round that is not one step of two options (#290)", async () => {
    const snapshot = round("won");
    at(snapshot, "config")["steps"] = [
      { index: 0, optionCount: 3, multiplier: 1.5 },
    ];
    const evidence = await evidenceOf(snapshot);
    expect(verdictOf(evidence, checksWith({}))).toEqual({
      kind: "not-recomputable",
      reason: "payout-not-recomputed",
    });
  });

  it.each(["voided", "refused"] as const)(
    "is not recomputable as %s, not as not ended, for an idle round that will not be played",
    async reason => {
      const evidence = await evidenceOf(round("idle"));
      expect(
        verdictOf({ ...evidence, closure: reason }, checksWith({})),
      ).toEqual({ kind: "not-recomputable", reason });
    },
  );

  it("still reports a failed check of a voided round before saying it was voided", async () => {
    const evidence = await evidenceOf(round("idle"));
    expect(
      verdictOf(
        { ...evidence, closure: "voided" },
        checksWith({ 3: failed(3) }),
      ),
    ).toEqual({ kind: "mismatch", failed: [3] });
  });

  it("treats a not-checked check as no failure", async () => {
    const evidence = await evidenceOf(round("canceled"));
    const checks = checksWith({ 5: notChecked(5, "n"), 7: notChecked(7, "n") });
    expect(verdictOf(evidence, checks)).toEqual({ kind: "matches" });
  });
});

describe("verifyRound", () => {
  it("runs checks 1 to 7 and 10, in order, for the asked id", async () => {
    const report = await run(round("canceled"));
    expect(report.roundId).toBe(ROUND_ID);
    expect(report.checks.map(c => c.id)).toEqual(ALL);
  });

  it("shows checks 5 and 7 as not applying to a canceled round without reveals", async () => {
    const report = await run(round("canceled"));
    expect(statusOf(report, 5)).toBe("not-applicable");
    expect(statusOf(report, 7)).toBe("not-applicable");
    expect(report.checks.find(c => c.id === 5)?.note).toMatch(/canceled/u);
    // The round still reaches V-6: check 10 matches over its signed cancel,
    // qualified by check 6, which was not checked against the chain.
    expect(statusOf(report, 10)).toBe("matches");
    expect(report.verdict).toEqual({ kind: "matches", unrun: [6] });
  });

  it("shows check 6 as not applying to a canceled round with no reveals and no block value", async () => {
    const report = await run(round("canceled"), null);
    expect(statusOf(report, 5)).toBe("not-applicable");
    expect(statusOf(report, 6)).toBe("not-applicable");
    expect(report.verdict).not.toHaveProperty("unrun");
    expect(report.verdict).toEqual({ kind: "matches" });
  });

  it("runs no derivation for an unknown kernel version (V-12a)", async () => {
    const snapshot = round("won");
    snapshot["kernelVersion"] = 2;
    at(snapshot, "proofs.randomnessProof")["roundSecret"] = HASH_B;
    at(snapshot, "proofs.fairnessProof")["seed"] = HASH_B;
    const report = await run(snapshot);
    expect(statusOf(report, 5)).toBe("not-checked");
    expect(statusOf(report, 7)).toBe("not-checked");
    expect(report.checks.find(c => c.id === 5)?.comparisons).toEqual([]);
    expect(report.verdict).toEqual({
      kind: "not-recomputable",
      reason: "unknown-kernel",
    });
  });

  it("fails checks 5 and 7 for a won round without its round secret", async () => {
    const snapshot = round("won");
    at(snapshot, "proofs.fairnessProof")["seed"] = HASH_B;
    const report = await run(snapshot);
    expect(statusOf(report, 5)).toBe("mismatch");
    expect(statusOf(report, 7)).toBe("mismatch");
    expect(report.verdict).toEqual({ kind: "mismatch", failed: [5, 7] });
  });

  it("lets checks wait for the end of a round that has not ended", async () => {
    const snapshot = round("active");
    delete at(snapshot, "proofs.fairnessProof")["readyHash"];
    const report = await run(snapshot, null);
    const four = report.checks.find(c => c.id === 4);
    expect(four?.status).toBe("not-checked");
    expect(four?.note).toMatch(/waits for the round's end/u);
    const six = report.checks.find(c => c.id === 6);
    expect(six?.status).toBe("not-checked");
    expect(six?.note).toBe(M["block.none"]);
    expect(report.verdict).toEqual({
      kind: "not-recomputable",
      reason: "not-ended",
    });
  });

  it("keeps a present, differing value a mismatch while the round runs", async () => {
    const snapshot = round("active");
    at(snapshot, "proofs.fairnessProof")["readyHash"] = HASH_B;
    const report = await run(snapshot);
    expect(statusOf(report, 4)).toBe("mismatch");
    expect(report.verdict).toEqual({ kind: "mismatch", failed: [4] });
  });

  it("takes the stored block value as given: check 6 is not checked, never matches, and shows the value", async () => {
    const report = await run(round("canceled"));
    const six = report.checks.find(c => c.id === 6);
    expect(six?.status).toBe("not-checked");
    expect(six?.note).toBe(M["block.stored"]);
    expect(six?.comparisons).toEqual([]);
    expect(six?.details).toContainEqual({
      label: "block value (stored with the round)",
      value: HASH_A,
    });
  });

  it("has no explorer link for an entropy chain the page knows none of", async () => {
    const report = await run(round("canceled"));
    expect(report.checks.find(c => c.id === 6)?.explorerUrl).toBeUndefined();
  });

  it("links the block of a Solana cluster in its public explorer", async () => {
    const report = await verifyRound(
      config,
      withBlockValue(await onChain(103, 380_000_000n), HASH_A),
      ROUND_ID,
    );
    expect(report.checks.find(c => c.id === 6)?.explorerUrl).toBe(
      "https://explorer.solana.com/block/380000000?cluster=devnet",
    );
  });

  it("waits for a round that carries no entropy block or proofs yet", async () => {
    const snapshot = round("active");
    Reflect.deleteProperty(snapshot, "proofs");
    const report = await run(snapshot);
    expect(statusOf(report, 2)).toBe("not-checked");
    expect(statusOf(report, 3)).toBe("not-checked");
    expect(statusOf(report, 6)).toBe("not-checked");
    expect(report.verdict).toEqual({
      kind: "not-recomputable",
      reason: "not-ended",
    });
  });

  it("fails an ended round that carries no entropy block or proofs", async () => {
    const snapshot = round("won");
    Reflect.deleteProperty(snapshot, "proofs");
    const report = await run(snapshot);
    expect(statusOf(report, 2)).toBe("mismatch");
    expect(statusOf(report, 3)).toBe("mismatch");
    expect(report.verdict.kind).toBe("mismatch");
  });
});
