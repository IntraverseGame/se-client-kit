// Checks 5 and 7 of a config round (V-12): the reveals a round carries decide
// how they run, and the kernel's derivations (`fairness-checks.ts` and
// `seed-outcome-check.ts`, keyed on
// the kernel version, V-12a) recompute them. `verify-round.ts` runs them.

import {
  type CheckId,
  type CheckResult,
  compare,
  notChecked,
  settled,
} from "./check-result.ts";
import { checkCommitments, type EndedStatus } from "./fairness-checks.ts";
import type { Hash32 } from "./hex.ts";
import { isOneStepTwoOptions, type RoundEvidence } from "./round-evidence.ts";
import { fromKernel } from "./round-report.ts";
import { checkSeedAndOutcome } from "./seed-outcome-check.ts";

/** Checks 5 and 7 need the reveals; what a round carries decides how. */
const revealsOf = (evidence: RoundEvidence) => {
  const roundSecret = evidence.randomnessProof?.roundSecret as
    | Hash32
    | undefined;
  const seed = evidence.fairnessProof?.seed as Hash32 | undefined;
  return { roundSecret, seed };
};

const missingReveals = (id: CheckId): CheckResult =>
  settled(
    id,
    [
      compare("randomnessProof.roundSecret", "revealed"),
      compare("fairnessProof.seed", "revealed"),
    ],
    { note: "A reveal is missing." },
  );

/** The bet the signed `newRound` carries, when the round has one. */
const authorizedBetOf = (evidence: RoundEvidence) => {
  const signed = evidence.createRoundAuth?.newRound;
  return signed === undefined
    ? undefined
    : { value: signed.betAmount, currency: signed.currency };
};

/**
 * The longest played path check 7 derives: each step costs up to 24 hashes, so
 * the cap keeps an untrusted body from stalling the page. The verify API
 * document bounds a node (options <= 25, losers <= 24), not the path:
 * `recomputed.steps` has no `maxItems`. shortcut: a page-side limit; a path
 * longer than this is "not checked", not derived; raise it when a game needs
 * it.
 */
const MAX_PLAYED_STEPS = 1000;

/**
 * Checks 5 and 7 of an ended config round of a known kernel version, of any
 * shape, with block N's agreed hash (`undefined` when check 6 has none). Check
 * 7's status and payout are recomputed for a one-step, two-option round only.
 */
export const recomputeFairness = async (
  evidence: RoundEvidence,
  agreed: Hash32 | undefined,
): Promise<[CheckResult, CheckResult]> => {
  const { roundSecret, seed } = revealsOf(evidence);
  const proof = evidence.randomnessProof;
  const version = evidence.kernelVersion;
  const status = evidence.status as EndedStatus;
  if (
    status === "canceled" &&
    roundSecret === undefined &&
    seed === undefined
  ) {
    const note = "A canceled round is not guaranteed to carry its reveals.";
    return [notChecked(5, note), notChecked(7, note)];
  }
  if (proof === undefined || roundSecret === undefined || seed === undefined) {
    return [missingReveals(5), missingReveals(7)];
  }
  const commitments = fromKernel(
    5,
    await checkCommitments(version, {
      roundSecretHash: proof.roundSecretHash as Hash32,
      roundSecret,
      seedHash: (evidence.fairnessProof?.seedHash ?? "0x") as Hash32,
      seed,
    }),
  );
  if (agreed === undefined) {
    return [commitments, notChecked(7, "It needs block N's hash (check 6).")];
  }
  if (evidence.steps.length > MAX_PLAYED_STEPS) {
    return [
      commitments,
      notChecked(7, "The played path is too long for this page to derive."),
    ];
  }
  const [step] = evidence.steps;
  const outcome = fromKernel(
    7,
    await checkSeedAndOutcome(version, {
      blockValue: agreed,
      roundSecret,
      seed,
      status,
      // The path and the picks are the API's replay (V-13, #292).
      // A node the terms lack gives a `k` the kernel refuses, never a guess.
      steps: evidence.steps.map(played => ({
        n: played.optionCount,
        k: evidence.terms[played.node]?.losers ?? -1,
        losers: played.losers,
      })),
      coinFlip: isOneStepTwoOptions(evidence)
        ? {
            selectedIndex: step?.selectedIndex,
            bet: evidence.bet,
            authorizedBet: authorizedBetOf(evidence),
            payoutTerms: evidence.payoutTerms,
            payout: evidence.payout?.formatted,
          }
        : undefined,
    }),
  );
  return [commitments, outcome];
};
