// VT-17: check 10 in a round's run and verdict (V-23), items 1 to 4 built. The
// vendored `valid/coinflip-active-ready-hash` round, as `canceled`, carries the
// vendored `signed-action/coinflip-cancel` vector's own signed cancel over its
// T_0. While items 5 to 9 are not built, check 10 is "not checked" and does
// not decide the verdict: a round that matches without actions still matches
// with them; only a mismatch of items 1 to 4 makes the round V-7's.

import { snapshotVectors } from "@intraverse/se-client-contracts/testing";
import { describe, expect, it } from "vitest";

import type { CheckResult } from "./check-result.ts";
import {
  chainDeps,
  configFor,
  evidenceOf,
  ROUND_ID,
  RPC_URLS,
  signatureVector,
  validSnapshot,
} from "./fixtures/rounds.ts";
import type { RoundEvidence, SignedActionEvidence } from "./round-evidence.ts";
import type { RoundReport } from "./round-report.ts";
import { verifyRound } from "./verify-round.ts";

const HASH = `0x${"ab".repeat(32)}`;
const config = configFor(signatureVector("create-round-auth-accept").pinned);

type CancelVector = {
  readonly eip712: { readonly message: { readonly previous: string } };
  readonly signature: { readonly hex: string };
  readonly structHash: string;
};
const cancelVector = snapshotVectors.signedAction[
  "coinflip-cancel"
] as unknown as CancelVector;

/** The vector's own signed cancel, as the body's action. */
const cancel = (): SignedActionEvidence => ({
  sequence: 1,
  kind: "cancel",
  action: "cancel",
  path: [],
  previous: cancelVector.eip712.message.previous,
  signature: cancelVector.signature.hex,
});

const roundWith = async (
  status: string,
  change: Partial<RoundEvidence> = {},
): Promise<RoundEvidence> => {
  const snapshot = validSnapshot("coinflip-active-ready-hash");
  snapshot["status"] = status;
  return { ...(await evidenceOf(snapshot)), ...change };
};

const run = (evidence: RoundEvidence): Promise<RoundReport> =>
  verifyRound(
    chainDeps(Object.fromEntries(RPC_URLS.map(url => [url, { hash: HASH }]))),
    config,
    evidence,
    ROUND_ID,
  );

const check10 = (report: RoundReport): CheckResult | undefined =>
  report.checks.find(c => c.id === 10);

describe("check 10 in a round's run (V-23)", () => {
  it("authenticates the vector's signed cancel, and the round still matches", async () => {
    const report = await run(
      await roundWith("canceled", {
        actions: [cancel()],
        transcriptHash: cancelVector.structHash,
      }),
    );
    const result = check10(report);
    expect(result?.comparisons.every(c => c.matches)).toBe(true);
    expect(result?.comparisons).toHaveLength(4);
    // Items 5 to 9 are not built: not "matches", and not a reason to fail.
    expect(result?.status).toBe("not-checked");
    expect(report.verdict).toEqual({ kind: "matches" });
  });

  it("a round with no action still matches today", async () => {
    const report = await run(await roundWith("canceled"));
    expect(check10(report)?.status).toBe("not-checked");
    // No signed cancel authenticates it: matches, but not as the player's.
    expect(report.verdict).toEqual({ kind: "matches", unsigned: "cancel" });
  });

  it("a bad signature makes the round V-7's, naming check 10", async () => {
    const report = await run(
      await roundWith("canceled", {
        actions: [{ ...cancel(), signature: `0x${"11".repeat(65)}` }],
      }),
    );
    expect(check10(report)?.status).toBe("mismatch");
    expect(report.verdict).toEqual({ kind: "mismatch", failed: [10] });
  });

  it("a wrong transcriptHash makes the round V-7's", async () => {
    const report = await run(
      await roundWith("canceled", {
        actions: [cancel()],
        transcriptHash: HASH,
      }),
    );
    expect(report.verdict).toEqual({ kind: "mismatch", failed: [10] });
  });

  it("a round that has not ended waits: check 10 is not checked, never a mismatch", async () => {
    const report = await run(
      await roundWith("active", {
        actions: [{ ...cancel(), signature: `0x${"11".repeat(65)}` }],
      }),
    );
    expect(check10(report)?.status).toBe("not-checked");
    expect(check10(report)?.actions).toBeUndefined();
    expect(report.verdict).toEqual({
      kind: "not-recomputable",
      reason: "not-ended",
    });
  });
});
