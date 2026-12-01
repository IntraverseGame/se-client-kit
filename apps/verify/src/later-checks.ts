// The checks that follow the fairness checks of a config round (V-22, V-23):
// check 9, the key delegation, when the round carries one, and check 10, the
// signed actions. Check 10 uses the registry pair check 3 selected (V-3b).

import type { Bytes32 } from "@intraverse/se-client-signing";

import { type CheckResult, PAYOUT_COMPARISON } from "./check-result.ts";
import type { VerifyConfig } from "./environment-config.ts";
import { checkKeyDelegation } from "./key-delegation-check.ts";
import { earlierPairOf } from "./pin-pairs.ts";
import type { RoundEvidence } from "./round-evidence.ts";
import { checkSignedActions } from "./signed-actions-check.ts";

/**
 * Checks 9 (when the round carries a delegation) and 10, in that order.
 * `created` is check 3's recomputed value; `outcome` is check 7, whose derived
 * losers and recomputed payout check 10 reads. Check 9 is fixed at the start
 * and does not wait for the round's end; check 10 waits itself (V-23).
 */
export const laterChecks = (
  evidence: RoundEvidence,
  config: VerifyConfig,
  created: Bytes32 | undefined,
  ended: boolean,
  outcome: CheckResult,
): readonly CheckResult[] => {
  const auth = evidence.createRoundAuth;
  const { keyDelegation } = evidence;
  const pins =
    (auth === undefined ? undefined : earlierPairOf(auth, config)) ?? config;
  return [
    ...(keyDelegation === undefined
      ? []
      : [checkKeyDelegation(keyDelegation, auth?.newRound, ended)]),
    checkSignedActions(
      evidence,
      pins,
      created,
      ended,
      outcome.losers,
      outcome.comparisons.find(c => c.name === PAYOUT_COMPARISON)?.recomputed,
    ),
  ];
};
