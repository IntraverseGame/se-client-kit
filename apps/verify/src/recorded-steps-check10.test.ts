// V-23, VT-17: check 10 over the five recorded verify bodies `verify/v1/<case>`
// (vendored, test-only), run by the page's own check functions: check 3's
// `created` under the body's own registry pair (the bodies come from a local
// test stack, so their pair is not the page's), check 5 and check 7's losers
// over the body's reveals with its entropy value as block N's hash, then check
// 10. They are the first multi-step signed rounds: check 10 matches for each
// with item 8 run, and the round still ends at `payout-not-recomputed` (#290).
// Checks 2 and 6 cannot be reproduced here and are stand-ins in the verdict.

import { verifyBodies } from "@intraverse/se-client-contracts/testing";
import { describe, expect, it } from "vitest";

import { checkSignature } from "./auth-checks.ts";
import { recomputeFairness } from "./fairness-run.ts";
import { configFor } from "./fixtures/rounds.ts";
import { MESSAGES as M } from "./messages.ts";
import type { RoundEvidence, SignedActionEvidence } from "./round-evidence.ts";
import { checkSignedActions } from "./signed-actions-check.ts";
import { parseEvidence } from "./verify-body.ts";
import { verdictOf } from "./verify-round.ts";

type Name = keyof typeof verifyBodies.v1;
type Body = {
  readonly commitment: {
    readonly adminSigner: string;
    readonly registryChainId: number;
    readonly registryAddress: string;
  };
  readonly entropy: { readonly value: string };
};

const NAMES = Object.keys(verifyBodies.v1).toSorted() as Name[];
const ZERO32 = `0x${"00".repeat(32)}`;
const ZERO65 = `0x${"00".repeat(65)}`;

/** Checks 3, 5, 7, and 10 over a recorded body, as the page runs them. */
const run = async (
  name: Name,
  change: (evidence: RoundEvidence) => RoundEvidence = e => e,
) => {
  const body = verifyBodies.v1[name] as unknown as Body;
  const evidence = change(parseEvidence(body) as RoundEvidence);
  const config = configFor({
    signer: body.commitment.adminSigner,
    chainId: body.commitment.registryChainId,
    verifyingContract: body.commitment.registryAddress,
  } as Parameters<typeof configFor>[0]);
  const signature = checkSignature(evidence, config);
  const [commitments, outcome] = await recomputeFairness(
    evidence,
    body.entropy.value as Parameters<typeof recomputeFairness>[1],
  );
  const check10 = checkSignedActions(
    evidence,
    config,
    signature.created,
    true,
    outcome.losers,
  );
  return {
    evidence,
    signature,
    commitments,
    outcome,
    check10,
    item8: check10.comparisons.find(c => c.name.startsWith(M["actions.item8"])),
  };
};

/**
 * The body's actions with `extra` appended (a tamper: its signature is not
 * checked by item 8).
 */
const appended =
  (...extra: SignedActionEvidence[]) =>
  (evidence: RoundEvidence): RoundEvidence => ({
    ...evidence,
    actions: [...evidence.actions, ...extra],
  });

const signed = (
  sequence: number,
  kind: SignedActionEvidence["kind"],
  action: string,
  path: readonly number[],
): SignedActionEvidence => ({
  sequence,
  kind,
  action,
  path,
  previous: ZERO32,
  signature: ZERO65,
});

describe("check 10 over the recorded steps bodies", () => {
  it.each(NAMES)(
    "%s: checks 3, 5, and 7 match, and check 10 matches with item 8 run",
    async name => {
      const { signature, commitments, outcome, check10, item8 } =
        await run(name);
      expect(signature.result.status).toBe("matches");
      expect(commitments.status).toBe("matches");
      expect(outcome.status).toBe("matches");
      expect(check10.comparisons.filter(c => !c.matches)).toEqual([]);
      expect(check10.status).toBe("matches");
      expect(item8?.matches).toBe(true);
      expect(check10.actions?.unchecked).toEqual([M["actions.completeness"]]);
    },
  );

  it.each(NAMES)(
    "%s: the verdict is payout-not-recomputed (#290), never a match",
    async name => {
      const { evidence, signature, commitments, outcome, check10 } =
        await run(name);
      expect(
        verdictOf(evidence, [
          { id: 1, title: "stand-in", status: "matches", comparisons: [] },
          { id: 2, title: "stand-in", status: "matches", comparisons: [] },
          signature.result,
          { id: 6, title: "stand-in", status: "matches", comparisons: [] },
          commitments,
          outcome,
          check10,
        ]),
      ).toEqual({ kind: "not-recomputable", reason: "payout-not-recomputed" });
    },
  );

  it("an action after the cash-out is a mismatch of item 8 naming it", async () => {
    const { check10, item8 } = await run(
      "steps-cash-out",
      appended(signed(4, "cash_out", "cash out", [0, 1])),
    );
    expect(check10.status).toBe("mismatch");
    expect(item8?.name).toBe(`${M["actions.item8"]}, action 4`);
    expect(item8?.recomputed).toBe(`${M["actions.afterCashOut"]} (action 3)`);
  });

  it("an action after the losing pick is a mismatch of item 8 naming it", async () => {
    const { check10, item8 } = await run(
      "steps-loss",
      appended(signed(3, "action", "pick row 2 tile 0", [0, 1, 2])),
    );
    expect(check10.status).toBe("mismatch");
    expect(item8?.recomputed).toBe(
      `${M["actions.afterLosingPick"]} (action 2)`,
    );
  });

  it("a cash-out after the full-depth win's last pick is a mismatch of item 8", async () => {
    const { check10, item8 } = await run(
      "steps-full-depth-win",
      appended(signed(4, "cash_out", "cash out", [0, 1, 2])),
    );
    expect(check10.status).toBe("mismatch");
    expect(item8?.recomputed).toBe(`${M["actions.afterLastPick"]} (action 3)`);
  });

  it("a cancel after another action is a mismatch of item 8", async () => {
    const { check10, item8 } = await run(
      "steps-expired",
      appended(signed(2, "cancel", "cancel", [])),
    );
    expect(check10.status).toBe("mismatch");
    expect(item8?.name).toBe(`${M["actions.item8"]}, action 2`);
    expect(item8?.recomputed).toBe(M["actions.cancelAlone"]);
  });

  it("the cancel body's cancel with sequence 2 is item 1's mismatch; item 8 holds for a lone cancel", async () => {
    const { check10, item8 } = await run("steps-cancel", e => ({
      ...e,
      actions: e.actions.map(a => ({ ...a, sequence: 2 })),
    }));
    expect(check10.status).toBe("mismatch");
    expect(check10.comparisons.find(c => !c.matches)?.name).toContain(
      `${M["actions.order"]}, action 1`,
    );
    expect(item8?.matches).toBe(true);
  });

  it("the expired body stops at a surviving pick: no violation", async () => {
    const { evidence, item8 } = await run("steps-expired");
    expect(evidence.closeReason).toBe("expired");
    expect(item8?.matches).toBe(true);
  });
});
