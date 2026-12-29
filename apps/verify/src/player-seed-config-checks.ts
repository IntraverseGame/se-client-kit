// Checks 9 and 10 of a `player-seed` config round (V-38): the key delegation
// and the signed actions, over the opening record in place of `createRoundAuth`.

import { batchedCloseOf } from "./batched-close.ts";
import { type CheckResult, PAYOUT_COMPARISON } from "./check-result.ts";
import { checkKeyDelegation } from "./key-delegation-check.ts";
import type { SeedFacts } from "./player-seed-facts.ts";
import { noOpeningRecord } from "./record-read.ts";
import { checkSignedActions } from "./signed-actions-check.ts";
import { newRound } from "./verify-new-round.ts";
import { Bad } from "./verify-readers.ts";

/** Checks 9 and 10 of a config round, over its opening record (V-38). */
export const configChecks = (
  f: SeedFacts,
  ended: boolean,
  outcome: CheckResult,
  seedHash: string | undefined,
): readonly CheckResult[] => {
  const { evidence } = f;
  const record = evidence.playerSeed?.openingRecord;
  const read = record === undefined ? Bad : newRound(record);
  const opened = read === Bad ? undefined : read;
  return [
    ...(evidence.keyDelegation === undefined
      ? []
      : [checkKeyDelegation(evidence.keyDelegation, opened, ended)]),
    opened === undefined || f.pair === undefined || f.record === undefined
      ? noOpeningRecord(10)
      : checkSignedActions(
          evidence,
          f.pair.pin,
          f.record.hash as `0x${string}`,
          ended,
          outcome.losers,
          outcome.comparisons.find(c => c.name === PAYOUT_COMPARISON)
            ?.recomputed,
          { newRound: opened, seedHash, closeItem: batchedCloseOf(f) },
        ),
  ];
};
