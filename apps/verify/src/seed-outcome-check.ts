// Check 7 (seed and outcome) of a config round (specs/verify-page.md, V-12),
// keyed on the round's kernel version (V-12a): the seed and each played step's
// losers hold for any shape of terms; the status and the payout are Coin Flip's
// own rule (a one-step, two-option round) or, over the signed path, the steps
// payout schedule's (#290). Check 5 and the shared helpers are in
// `fairness-checks.ts`.

import { STATUS_COMPARISON } from "./check-result.ts";
import {
  compare,
  type Comparison,
  decode,
  type Derived,
  type EndedStatus,
  type KernelCheck,
  recompute,
} from "./fairness-checks.ts";
import { hashFromBytes, type Hash32 } from "./hex.ts";
import { KernelError } from "./kernel-error.ts";
import type { Kernel } from "./kernels.ts";
import { payoutOf } from "./outcome-payout.ts";
import {
  type AmountEvidence,
  settle,
  settleSteps,
  type StepsEvidence,
} from "./outcome-settle.ts";
import { endOfSteps } from "./steps-end.ts";

/** One step of the played path: its node's `(n, k)` and the replay's losers. */
export type PlayedStep = {
  /** The node's `options`. */
  readonly n: number;
  /** The node's `losers`. */
  readonly k: number;
  /** `recomputed.steps[].losers`, the API's replay. */
  readonly losers: readonly number[] | undefined;
};

/**
 * What only a one-step, two-option round is recomputed for by Coin Flip's own
 * rule (`isOneStepTwoOptions`): the status its pick gives and the payout that
 * gives.
 */
export type CoinFlipEvidence = AmountEvidence & {
  /** `recomputed.steps[0].option`, the player's pick. */
  readonly selectedIndex?: number | undefined;
};

/** Check 7's evidence, with both reveals. */
export type OutcomeEvidence = {
  /**
   * Block N's hash: the one check 6 agreed on, or, until the quorum read is
   * built, `randomnessProof.blockValue`.
   */
  readonly blockValue: Hash32;
  /** `randomnessProof.roundSecret`. */
  readonly roundSecret: Hash32;
  /** `fairnessProof.seed`, the revealed seed. */
  readonly seed: Hash32;
  readonly status: EndedStatus;
  /** The played path, from `recomputed.steps` and `game.terms.nodes`. */
  readonly steps: readonly PlayedStep[];
  /** Set for a one-step, two-option round only. */
  readonly coinFlip?: CoinFlipEvidence | undefined;
  /**
   * Set for a round of another shape whose played path is the signed one (check
   * 10's items 5 to 7 matched); without it nothing of the status and the payout
   * is recomputed.
   */
  readonly signedSteps?: StepsEvidence | undefined;
};

/** Coin Flip's one step: two options, one of which loses. */
const ONE_STEP_TWO_OPTIONS = [{ n: 2, k: 1 }] as const;

const NO_SIGNED_PATH =
  "The status and the payout are recomputed over the signed path, and none was read (check 10).";

const NOT_COVERED =
  "The status and the payout are not recomputed: the signed actions end this round in a way the vendored steps payout vectors and the verify API document do not cover.";

/**
 * The status a pick gives against the losing index, or `undefined` when there
 * is no pick or it is not a whole number in [0, n): such a pick fails the
 * status comparison (decided by the human, 2026-10-19).
 */
const outcomeOf = (
  selectedIndex: number | undefined,
  losingIndex: number,
  n: number,
): EndedStatus | undefined => {
  if (
    selectedIndex === undefined ||
    !Number.isSafeInteger(selectedIndex) ||
    selectedIndex < 0 ||
    selectedIndex >= n
  ) {
    return undefined;
  }
  return selectedIndex === losingIndex ? "lost" : "won";
};

const losersText = (losers: readonly number[]): string =>
  losers.length === 0 ? "none" : losers.join(", ");

/**
 * Each played step's losers, StepsDerive(seed, steps)[j] over the `(n, k)` of
 * its node, compared with the replay's; a `canceled` round compares a step only
 * when the replay names its losers (a step whose node has losers and whose
 * replay names none is shown, not compared). `values` starts with the seed.
 */
export const compareLosers = (
  kernel: Kernel,
  seed: Uint8Array,
  steps: readonly PlayedStep[],
  canceled: boolean,
) => {
  const derived = kernel.stepsDerive(seed, steps);
  const values: Record<string, string> = { seed: hashFromBytes(seed) };
  const comparisons: Comparison[] = [];
  for (const [j, step] of steps.entries()) {
    const name = `step ${String(j + 1)} losers`;
    const recomputed = losersText(derived[j]?.losers ?? []);
    values[name] = recomputed;
    const given = step.losers;
    if (canceled && (given?.length ?? 0) === 0 && step.k > 0) continue;
    comparisons.push(compare(name, recomputed, given && losersText(given)));
  }
  return { derived, comparisons, values };
};

/**
 * Check 7: the seed is Seed(blockValue, roundSecret) and equals the revealed
 * seed; each played step's losers are StepsDerive(seed, steps)[j], from the
 * `(options, losers)` of its node, and equal the replay's. A `canceled` round
 * compares a step's losers only when the evidence carries them (a step whose
 * node has losers and whose replay names none is shown, not compared).
 *
 * A one-step, two-option round (`coinFlip` set) goes on: it is `won` when the
 * pick is not the losing index, `lost` when it is, which equals its status (a
 * pick that is not a whole number in [0, 2) fails that comparison), and, for
 * `won` and `lost`, the payout follows from that outcome: 0 when the pick
 * loses, Coin Flip's schedule over `game.terms` and the bet when it survives,
 * written in the bet's decimals and currency and compared with the body's
 * `payout` (decided by the human, 2026-10-29, OQ-B9). The bet is the signed
 * `newRound`'s: the body's `bet` must equal its amount and currency, or the bet
 * comparisons fail and no payout is derived from it. A round of another shape
 * with a signed path (`signedSteps`) is compared the same way over its signed
 * actions' end (#290); without one, or with an end the sources do not cover,
 * the status and the payout are not recomputed, and the result says so.
 */
export const checkSeedAndOutcome = (
  kernelVersion: number,
  evidence: OutcomeEvidence,
): Promise<KernelCheck> =>
  recompute(kernelVersion, async kernel => {
    const blockValue = decode("blockValue", evidence.blockValue);
    const secret = decode("roundSecret", evidence.roundSecret);
    return outcomeOfSeed(
      kernel,
      await kernel.seed(blockValue, secret),
      evidence,
    );
  });

/** What follows the seed in check 7's evidence. */
export type OutcomeInputs = Omit<
  OutcomeEvidence,
  "blockValue" | "roundSecret" | "seed"
> & {
  /** The revealed seed, when the body carries one: compared, never needed. */
  readonly seed?: Hash32 | undefined;
};

/**
 * Check 7's outcome half over a seed the caller derived (the `player-seed` rule
 * set's round seed, V-38 check 17): the same derivation, comparisons and payout
 * as `checkSeedAndOutcome`, with the seed taken as given.
 */
export const checkOutcomeOfSeed = (
  kernelVersion: number,
  seed: Hash32,
  evidence: OutcomeInputs,
): Promise<KernelCheck> =>
  recompute(kernelVersion, kernel =>
    Promise.resolve(outcomeOfSeed(kernel, decode("seed", seed), evidence)),
  );

const outcomeOfSeed = (
  kernel: Kernel,
  seed: Uint8Array,
  evidence: OutcomeInputs,
): Derived => {
  const { coinFlip, signedSteps } = evidence;
  const canceled = evidence.status === "canceled";
  // A won or lost Coin Flip round whose replay played no step still has its
  // one step; a canceled round derives nothing for an empty path.
  const steps: readonly PlayedStep[] =
    evidence.steps.length === 0 && coinFlip !== undefined && !canceled
      ? [{ ...ONE_STEP_TWO_OPTIONS[0], losers: undefined }]
      : evidence.steps;
  const { derived, comparisons, values } = compareLosers(
    kernel,
    seed,
    steps,
    canceled,
  );
  if (evidence.seed !== undefined) {
    comparisons.unshift(compare("seed", values["seed"], evidence.seed));
  }
  const losers = derived.map(step => step.losers);
  if (coinFlip === undefined) {
    const end =
      signedSteps === undefined ? undefined : endOfSteps(signedSteps, losers);
    if (signedSteps === undefined || end === undefined) {
      return {
        comparisons,
        values,
        losers,
        note: signedSteps === undefined ? NO_SIGNED_PATH : NOT_COVERED,
      };
    }
    const settled = settleSteps(kernel, signedSteps, end, evidence.status);
    return {
      comparisons: [...comparisons, ...settled.comparisons],
      values: { ...values, ...settled.values },
      losers,
      note: settled.note,
    };
  }
  if (canceled) return { comparisons, values, losers };
  const [losingIndex] = derived[0]?.losers ?? [];
  if (losingIndex === undefined) throw new KernelError("k-out-of-range");
  const outcome = outcomeOf(
    coinFlip.selectedIndex,
    losingIndex,
    ONE_STEP_TWO_OPTIONS[0].n,
  );
  comparisons.push(compare(STATUS_COMPARISON, outcome, evidence.status));
  const { payoutTerms } = coinFlip;
  const paid = settle(coinFlip, bet =>
    payoutOf(kernel, outcome, bet, payoutTerms),
  );
  return {
    comparisons: [...comparisons, ...paid.comparisons],
    values:
      paid.written === undefined ? values : { ...values, payout: paid.written },
    losers,
  };
};
