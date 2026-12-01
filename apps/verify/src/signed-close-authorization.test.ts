// Check 10, item 10 (V-23, VT-17): the engine's signed close statement over a
// list of signed actions. The lists and the close statement are signed here by
// ephemeral `createSigner` keys (OQ-SA15), so each field is changed on its own:
// `signed` is what the statement signs (a valid signature over other values),
// `after` what is changed once it is signed. The recorded bodies' own close
// statements are in `recorded-steps-check10.test.ts`.

import { describe, expect, it, vi } from "vitest";

import type { CheckResult } from "./check-result.ts";
import type { Comparison } from "./fairness-checks.ts";
import { surviving } from "./fixtures/check10-view.ts";
import { highS } from "./fixtures/rounds.ts";
import { ephemeralRound, type SignedRound } from "./fixtures/signed-actions.ts";
import {
  CLOSED_PAYOUT,
  closeAuthorizationOf,
  closedRound,
  withCloseAuthorization,
} from "./fixtures/signed-close.ts";
import { MESSAGES as M } from "./messages.ts";
import type { RoundEvidence } from "./round-evidence.ts";
import { checkSignedActions } from "./signed-actions-check.ts";

const withPayout = (
  round: SignedRound,
  evidence: RoundEvidence,
  payout?: string,
  pins = round.pins,
): CheckResult =>
  checkSignedActions(
    evidence,
    pins,
    round.created,
    true,
    surviving(evidence.actions.length),
    payout,
  );
const run = (
  round: SignedRound,
  evidence: RoundEvidence = round.evidence,
): CheckResult => withPayout(round, evidence, CLOSED_PAYOUT);

const closeComparisons = (result: CheckResult): readonly Comparison[] =>
  result.comparisons.filter(c => c.name.startsWith("close authorization"));
const failed = (result: CheckResult): readonly string[] =>
  closeComparisons(result)
    .filter(c => !c.matches)
    .map(c => c.name);

const SIGNATURE = M["actions.closeSignature"];
const LAST = M["actions.closeLast"];
const PAYOUT = M["actions.closePayout"];
const EXPIRED = M["actions.closeExpired"];

describe("the close authorization matches", () => {
  it("fixes the last action: check 10 matches, completeness is established", () => {
    const result = run(closedRound(3));
    expect(closeComparisons(result).map(c => c.name)).toEqual([
      SIGNATURE,
      LAST,
      PAYOUT,
      EXPIRED,
    ]);
    expect(failed(result)).toEqual([]);
    expect(result.status).toBe("matches");
    expect(result.actions?.complete).toBe(true);
    // The completeness label is gone; the result hash is the one field the
    // page cannot recompute.
    expect(result.actions?.unchecked).toEqual([M["actions.closeResultHash"]]);
  });

  it("a signed time limit agrees with the body's closeReason", () => {
    const round = closedRound(3, { expired: true });
    const result = run(round, { ...round.evidence, closeReason: "expired" });
    expect(failed(result)).toEqual([]);
    expect(result.status).toBe("matches");
  });

  it("a list that stops at a surviving pick is fixed by its statement", () => {
    expect(run(closedRound(1)).actions?.complete).toBe(true);
  });

  it("an expiry in the past, or the clock far ahead, is never a mismatch", () => {
    vi.useFakeTimers({ now: new Date("2100-01-01T00:00:00Z") });
    try {
      const result = run(closedRound(3, { expiry: 1 }));
      expect(failed(result)).toEqual([]);
      expect(result.status).toBe("matches");
    } finally {
      vi.useRealTimers();
    }
  });

  it("the payout is not compared when check 7 recomputed none, and says so", () => {
    const round = closedRound(3);
    const result = withPayout(round, round.evidence);
    expect(closeComparisons(result).map(c => c.name)).toEqual([
      SIGNATURE,
      LAST,
      EXPIRED,
    ]);
    expect(result.status).toBe("matches");
    expect(result.actions?.complete).toBe(true);
    expect(result.actions?.unchecked).toEqual([
      M["actions.closeResultHash"],
      M["actions.closeNoPayout"],
    ]);
  });
});

describe("a round with no close authorization keeps the label", () => {
  it("check 10 still matches, and completeness is not checked", () => {
    const result = run(ephemeralRound(3));
    expect(closeComparisons(result)).toEqual([]);
    expect(result.status).toBe("matches");
    expect(result.actions?.complete).toBe(false);
    expect(result.actions?.unchecked).toEqual([M["actions.completeness"]]);
  });
});

describe("a close authorization that does not fit is a mismatch", () => {
  it("another key's signature names the signature only", () => {
    const round = closedRound(3);
    const result = run(
      round,
      withCloseAuthorization(
        round.evidence,
        closeAuthorizationOf(closedRound(3)),
      ),
    );
    expect(failed(result)).toEqual([SIGNATURE]);
    expect(result.status).toBe("mismatch");
    expect(result.actions?.complete).toBe(false);
    expect(result.actions?.unchecked).toContain(M["actions.completeness"]);
  });

  it("the signer is the pinned one, never one the body names", () => {
    const round = closedRound(3);
    const auth = round.evidence.createRoundAuth as NonNullable<
      RoundEvidence["createRoundAuth"]
    >;
    const evidence = {
      ...round.evidence,
      createRoundAuth: { ...auth, signer: round.pins.runtimeSigner },
    };
    const pinned = {
      ...round.pins,
      runtimeSigner: `0x${"22".repeat(20)}` as const,
    };
    const result = withPayout(round, evidence, CLOSED_PAYOUT, pinned);
    expect(failed(result)).toEqual([SIGNATURE]);
  });

  it("a lastActionHash changed after signing fails the signature and the hash", () => {
    const round = closedRound(
      3,
      {},
      { lastActionHash: `0x${"22".repeat(32)}` },
    );
    expect(failed(run(round))).toEqual([SIGNATURE, LAST]);
  });

  it("a last action dropped from the list: the statement names one the list lacks", () => {
    const round = closedRound(3);
    const shorter = {
      ...round.evidence,
      actions: round.evidence.actions.slice(0, 2),
      transcriptHash: round.structHashes[1],
    };
    const result = run(round, shorter);
    // Items 1 to 4 hold for the shorter list; the close statement does not.
    expect(failed(result)).toEqual([LAST]);
    expect(result.status).toBe("mismatch");
    expect(result.actions?.complete).toBe(false);
  });

  it("a statement that names no action over a list that has some", () => {
    const round = closedRound(3, { lastActionHash: `0x${"00".repeat(32)}` });
    expect(failed(run(round))).toEqual([LAST]);
  });

  it("a payout off by one base unit, signed, names the payout only", () => {
    const result = run(closedRound(3, { payout: 4365n }));
    expect(failed(result)).toEqual([PAYOUT]);
    expect(closeComparisons(result).find(c => c.name === PAYOUT)).toMatchObject(
      { recomputed: CLOSED_PAYOUT, evidence: "43.65 USDT" },
    );
    expect(result.actions?.complete).toBe(true);
  });

  it("a payout changed after signing fails the signature and the payout", () => {
    const round = closedRound(
      3,
      {},
      { payout: { formatted: "43.65 USDT", value: 4365n, unit: "USDT" } },
    );
    expect(failed(run(round))).toEqual([SIGNATURE, PAYOUT]);
  });

  it("an Amount whose decimals differ from the bet's is named (they are not signed)", () => {
    const round = closedRound(
      3,
      {},
      { payout: { formatted: "4.364 USDT", value: 4364n, unit: "USDT" } },
    );
    const payout = closeComparisons(run(round)).find(c => c.name === PAYOUT);
    expect(payout?.matches).toBe(false);
    expect(payout?.evidence).toContain(M["actions.closeAmountSays"]);
  });

  it("an expired flag the body does not state, signed, names expired only", () => {
    const result = run(closedRound(3, { expired: true }));
    expect(failed(result)).toEqual([EXPIRED]);
    expect(result.status).toBe("mismatch");
  });

  it("an expired flag flipped after signing fails the signature and expired", () => {
    expect(failed(run(closedRound(3, {}, { expired: true })))).toEqual([
      SIGNATURE,
      EXPIRED,
    ]);
  });

  it("a closeReason the statement does not sign is a mismatch", () => {
    const round = closedRound(3);
    const result = run(round, { ...round.evidence, closeReason: "expired" });
    expect(failed(result)).toEqual([EXPIRED]);
  });

  it("a malleated signature (high s) is refused, never normalized", () => {
    const round = closedRound(3);
    const auth = closeAuthorizationOf(round);
    const result = run(
      round,
      withCloseAuthorization(round.evidence, {
        ...auth,
        signature: highS(auth.signature),
      }),
    );
    expect(failed(result)).toEqual([SIGNATURE]);
    expect(result.note).toContain(M["actions.refusedNote"]);
    expect(result.note).toContain("the close authorization");
  });

  it("a payout the registry cannot take (above uint128) is refused, never an exception", () => {
    const round = closedRound(
      3,
      {},
      { payout: { formatted: "x", value: 2n ** 128n, unit: "USDT" } },
    );
    const result = run(round);
    expect(failed(result)).toContain(SIGNATURE);
    expect(result.note).toContain("the close authorization, message");
  });
});

describe("a round with no signed action", () => {
  it("a statement over no action leaves the check not checked", () => {
    const result = run(closedRound(0));
    expect(result.status).toBe("not-checked");
    expect(result.comparisons).toEqual([]);
    expect(result.actions?.complete).toBe(false);
  });

  it("a statement that names an action is a list with every action dropped", () => {
    const result = run(
      closedRound(0, { lastActionHash: `0x${"22".repeat(32)}` }),
    );
    expect(result.status).toBe("mismatch");
    expect(failed(result)).toEqual([LAST]);
  });
});
