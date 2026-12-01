// VT-17: check 10 in a round's run and verdict (V-23). The vendored
// `valid/coinflip-active-ready-hash` round, as `canceled`, carries the vendored
// `signed-action/coinflip-cancel` vector's own signed cancel over its T_0. The
// round reaches V-6 only when check 10 matches (V-8, OQ-SA12): a round with no
// action is V-8's `actions-not-checked`, and a mismatch of any item makes the
// round V-7's.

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
import { MESSAGES as M } from "./messages.ts";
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
  it("authenticates the vector's signed cancel: check 10 matches, and so does the round", async () => {
    const report = await run(
      await roundWith("canceled", {
        actions: [cancel()],
        transcriptHash: cancelVector.structHash,
      }),
    );
    const result = check10(report);
    expect(result?.comparisons.every(c => c.matches)).toBe(true);
    // Items 1 to 4, then 5 to 9: a cancel alone is item 8's own comparison.
    expect(result?.comparisons).toHaveLength(9);
    expect(result?.comparisons.map(c => c.name)).toContain(
      `${M["actions.item8"]}, action 1`,
    );
    expect(result?.status).toBe("matches");
    expect(result?.actions?.unchecked).toEqual([M["actions.completeness"]]);
    expect(report.verdict).toEqual({ kind: "matches" });
  });

  it("a round with no action is not checked, and V-8's actions-not-checked", async () => {
    const report = await run(
      await roundWith("canceled", { actions: [], transcriptHash: undefined }),
    );
    expect(check10(report)?.status).toBe("not-checked");
    expect(report.verdict).toEqual({
      kind: "not-recomputable",
      reason: "actions-not-checked",
    });
  });

  it("a replay that disagrees with the signed path makes the round V-7's", async () => {
    const report = await run(
      await roundWith("canceled", {
        steps: [{ node: 0, optionCount: 2, selectedIndex: 0, losers: [1] }],
      }),
    );
    expect(check10(report)?.status).toBe("mismatch");
    expect(report.verdict).toEqual({ kind: "mismatch", failed: [10] });
  });

  it("a body with no replay is not checked at item 9: actions-not-checked", async () => {
    const report = await run(await roundWith("canceled", { hasReplay: false }));
    expect(check10(report)?.status).toBe("not-checked");
    expect(report.verdict).toEqual({
      kind: "not-recomputable",
      reason: "actions-not-checked",
    });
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
