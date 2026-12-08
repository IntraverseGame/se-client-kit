// A signed-start book round (specs/verify-page.md, V-24): what check 5 compares
// for it (item 2), and its "no start" result. Check 6 takes the signed
// `blockhash` as the stored block value (`block-check.ts`). Check 7 takes its
// book seed (item 4, `book-fairness.ts`); check 11 is its signed start (items 1
// and 5, `start-signature-check.ts`).

import {
  type CheckId,
  type CheckResult,
  compare,
  notChecked,
} from "./check-result.ts";
import type { Comparison } from "./fairness-checks.ts";
import { MESSAGES as M } from "./messages.ts";
import type { RoundEvidence } from "./round-evidence.ts";

type StartFields = NonNullable<RoundEvidence["signedStart"]>["playerStart"];

/** The document gives these fields to a signed-start book round only. */
export const isSignedStartRound = (evidence: RoundEvidence): boolean =>
  evidence.signedStart !== undefined ||
  evidence.receivedStarts !== undefined ||
  evidence.startRefusal !== undefined;

/** Check `id` of a signed-start round that publishes no start. */
export const noStart = (id: CheckId): CheckResult =>
  notChecked(id, M["start.none"]);

/** Item 2, in check 5: the signed `secretHash` is the round's commitment. */
export const secretHashItem = (
  evidence: RoundEvidence,
  start: StartFields,
): Comparison => ({
  ...compare(
    "secretHash",
    evidence.randomnessProof?.roundSecretHash,
    start.secretHash,
  ),
  labels: {
    recomputed: "commitment.roundSecretHash",
    evidence: "signedStart.secretHash",
  },
});
