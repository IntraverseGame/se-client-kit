// The five recorded verify bodies `verify/v1/steps-*` (vendored, test-only) run
// through the page's own check functions: check 3's `created` under the body's
// own registry pair (the bodies come from a local test stack, so their pair is
// not the page's), check 5 and checks 7 and 10 over the body's reveals with its
// entropy value as block N's hash. Checks 2 and 6 cannot be reproduced here:
// their inputs come from that stack, so a verdict stands them in with `matches`.

import { verifyBodies } from "@intraverse/se-client-contracts/testing";

import { checkSignature } from "../auth-checks.ts";
import { type CheckResult, PAYOUT_COMPARISON } from "../check-result.ts";
import { recomputeFairness } from "../fairness-run.ts";
import { MESSAGES as M } from "../messages.ts";
import type { RoundEvidence, SignedActionEvidence } from "../round-evidence.ts";
import { checkSignedActions } from "../signed-actions-check.ts";
import { parseEvidence } from "../verify-body.ts";
import { configFor } from "./rounds.ts";

export type RecordedName = keyof typeof verifyBodies.v1;
type Body = {
  readonly commitment: {
    readonly adminSigner: string;
    readonly registryChainId: number;
    readonly registryAddress: string;
  };
  readonly entropy: { readonly value: string };
};

export const RECORDED_NAMES = Object.keys(verifyBodies.v1)
  .filter(name => name.startsWith("steps-"))
  .toSorted() as RecordedName[];
const ZERO32 = `0x${"00".repeat(32)}`;
const ZERO65 = `0x${"00".repeat(65)}`;

/** Checks 3, 5, 7, and 10 over a recorded body, as the page runs them. */
export const runRecorded = async (
  name: RecordedName,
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
    outcome.comparisons.find(c => c.name === PAYOUT_COMPARISON)?.recomputed,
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

/** A check that stands in for one whose inputs a test cannot reproduce. */
export const standIn = (id: CheckResult["id"]): CheckResult => ({
  id,
  title: "stand-in",
  status: "matches",
  comparisons: [],
});

/**
 * The body's actions with `extra` appended (a tamper: its signature is not
 * checked by item 8).
 */
export const appended =
  (...extra: SignedActionEvidence[]) =>
  (evidence: RoundEvidence): RoundEvidence => ({
    ...evidence,
    actions: [...evidence.actions, ...extra],
  });

/** An action with no real signature, for a tamper only item 8 reads. */
export const signedAction = (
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
