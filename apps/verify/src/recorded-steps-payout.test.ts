// VT-19 (specs/verify-page.md, V-12 item 7, #290): the five recorded verify
// bodies `verify/v1/<case>` (vendored, test-only) reach "matches" end to end
// through the page's own check functions, with checks 2 and 6 as stand-ins (their
// inputs come from the backend's local test stack and cannot be reproduced
// here): check 3 under the body's own registry pair, check 5, check 7's seed,
// losers, status, and payout, and check 10 all match, so the verdict is
// "matches". Tampered copies name check 7.

import { describe, expect, it } from "vitest";

import type { CheckResult } from "./check-result.ts";
import { closeExpiredFlipped } from "./fixtures/recorded-close.ts";
import {
  RECORDED_NAMES as NAMES,
  type RecordedName,
  runRecorded,
  standIn,
} from "./fixtures/recorded-steps.ts";
import type { RoundEvidence } from "./round-evidence.ts";
import { formatAmount } from "./verify-amount.ts";
import { verdictOf } from "./verify-round.ts";

const run = async (
  name: RecordedName,
  change?: (evidence: RoundEvidence) => RoundEvidence,
) => {
  const recorded = await runRecorded(name, change);
  const { evidence, signature, commitments, outcome, check10 } = recorded;
  const checks: CheckResult[] = [
    standIn(1),
    standIn(2),
    signature.result,
    standIn(4),
    commitments,
    standIn(6),
    outcome,
    check10,
  ];
  return { ...recorded, verdict: verdictOf(evidence, checks) };
};

const compared = (check: CheckResult, name: string) =>
  check.comparisons.find(c => c.name === name);
const failed = (check: CheckResult): string[] =>
  check.comparisons.filter(c => !c.matches).map(c => c.name);

/** What the recorded bodies end with, and the payout the backend recorded. */
const ENDS: Record<string, { status: string; payout?: string }> = {
  "steps-cancel": { status: "canceled" },
  "steps-cash-out": { status: "won", payout: "0.21 USD" },
  "steps-expired": { status: "won", payout: "0.14 USD" },
  "steps-full-depth-win": { status: "won", payout: "0.28 USD" },
  "steps-loss": { status: "lost", payout: "0 USD" },
};

describe("the recorded steps bodies reach matches end to end", () => {
  it("holds the five cases", () => {
    expect([...NAMES]).toEqual(Object.keys(ENDS).toSorted());
  });

  it.each(Object.entries(ENDS))(
    "%s: check 7 recomputed the status and the payout, and the verdict is matches",
    async (name, end) => {
      const { evidence, outcome, verdict } = await run(name as RecordedName);
      expect(evidence.status).toBe(end.status);
      expect(outcome.status).toBe("matches");
      expect(compared(outcome, "status")).toMatchObject({
        recomputed: end.status,
        evidence: end.status,
        matches: true,
      });
      expect(compared(outcome, "payout")?.recomputed).toBe(end.payout);
      expect(evidence.payout?.formatted).toBe(end.payout);
      expect(verdict).toEqual({ kind: "matches" });
    },
  );

  it("steps-cancel has no payout or bet comparison; the others compare the signed bet", async () => {
    const cancel = await run("steps-cancel");
    expect(cancel.outcome.comparisons.map(c => c.name)).toEqual([
      "seed",
      "status",
    ]);
    const cashOut = await run("steps-cash-out");
    expect(cashOut.outcome.comparisons.map(c => c.name)).toEqual([
      "seed",
      "step 1 losers",
      "step 2 losers",
      "status",
      "bet amount",
      "bet currency",
      "payout",
    ]);
  });
});

const payoutPlusOne = (evidence: RoundEvidence): RoundEvidence => {
  const { payout } = evidence;
  if (payout === undefined) throw new TypeError("no payout to tamper");
  const value = payout.value + 1n;
  return {
    ...evidence,
    payout: { ...payout, value, formatted: formatAmount(value, 2, "USD") },
  };
};

const betPlusOne = (evidence: RoundEvidence): RoundEvidence => ({
  ...evidence,
  bet: evidence.bet && { ...evidence.bet, value: evidence.bet.value + 1n },
});

const lowerCap = (evidence: RoundEvidence): RoundEvidence => ({
  ...evidence,
  payoutTerms: evidence.payoutTerms && {
    ...evidence.payoutTerms,
    maxMultiplierMilli: 1500,
  },
});

describe("a tampered copy of a recorded body names check 7", () => {
  it.each(NAMES.filter(name => name !== "steps-cancel"))(
    "%s: a payout one base unit off",
    async name => {
      const { outcome, verdict } = await run(name, payoutPlusOne);
      expect(failed(outcome)).toEqual(["payout"]);
      expect(verdict).toEqual({ kind: "mismatch", failed: [7] });
    },
  );

  it.each([
    ["steps-cash-out", "lost"],
    ["steps-full-depth-win", "lost"],
    ["steps-loss", "won"],
    ["steps-cancel", "won"],
  ] as const)("%s: a status of %s", async (name, status) => {
    const { outcome, verdict } = await run(name, e => ({ ...e, status }));
    expect(failed(outcome)).toContain("status");
    expect(verdict.kind).toBe("mismatch");
  });

  it("steps-expired: a status of lost above the bet", async () => {
    const { outcome } = await run("steps-expired", e => ({
      ...e,
      status: "lost",
    }));
    expect(failed(outcome)).toEqual(["status"]);
  });

  it("steps-cash-out: a bet one base unit off the signed one", async () => {
    const { outcome } = await run("steps-cash-out", betPlusOne);
    expect(failed(outcome)).toEqual(["bet amount", "payout"]);
  });

  it("steps-cash-out: a payout under a lower multiplier cap is not the recorded one", async () => {
    const { outcome } = await run("steps-cash-out", lowerCap);
    expect(failed(outcome)).toEqual(["payout"]);
  });

  it.each(NAMES.filter(name => name !== "steps-cancel"))(
    "%s: a close statement that does not fit makes the verdict a mismatch of check 10",
    async name => {
      const { verdict } = await run(name, closeExpiredFlipped);
      expect(verdict).toEqual({ kind: "mismatch", failed: [10] });
    },
  );

  it("steps-expired without its time limit stops at a surviving pick: not recomputed, never a match", async () => {
    // The close statement is removed with it: its signed `expired` flag would
    // otherwise name the missing time limit (`recorded-steps-check10.test.ts`).
    const { outcome, verdict } = await run("steps-expired", e => ({
      ...e,
      closeReason: undefined,
      closeAuthorization: undefined,
    }));
    expect(outcome.status).toBe("matches");
    expect(compared(outcome, "status")).toBeUndefined();
    expect(verdict).toEqual({
      kind: "not-recomputable",
      reason: "payout-not-recomputed",
    });
  });
});
