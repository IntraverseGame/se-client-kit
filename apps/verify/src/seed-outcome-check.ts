// Check 7 (seed and outcome) of a config round (specs/verify-page.md, V-12),
// keyed on the round's kernel version (V-12a): the seed and each played step's
// losers hold for any shape of terms, and the status and the payout are Coin
// Flip's alone (a one-step, two-option round). Check 5 and the shared helpers
// are in `fairness-checks.ts`.

import {
  compare,
  type Comparison,
  decode,
  type EndedStatus,
  type KernelCheck,
  recompute,
} from "./fairness-checks.ts";
import { hashFromBytes, type Hash32 } from "./hex.ts";
import { KernelError } from "./kernel-error.ts";
import type { Kernel } from "./kernels.ts";
import { payoutOf } from "./outcome-payout.ts";
import type { BetEvidence, PayoutTermsEvidence } from "./round-evidence.ts";
import { formatAmount } from "./verify-amount.ts";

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
 * What only a one-step, two-option round is recomputed for (Coin Flip's shape,
 * `isOneStepTwoOptions`): the status its pick gives and the payout that gives.
 */
export type CoinFlipEvidence = {
  /** `recomputed.steps[0].option`, the player's pick. */
  readonly selectedIndex?: number | undefined;
  /**
   * The body's `bet`, the verify API's own claim: the payout is written in its
   * decimals and currency, and it is used only once it equals `authorizedBet`.
   */
  readonly bet?: BetEvidence | undefined;
  /**
   * The bet the signed `newRound` carries (`betAmount` and `currency`), the
   * only authenticated one; `undefined` when the round has no signed
   * authorization, which fails the bet comparisons (V-12, item 7).
   */
  readonly authorizedBet?: AuthorizedBet | undefined;
  /** `game.terms`' house edge and multiplier cap, for the payout. */
  readonly payoutTerms?: PayoutTermsEvidence | undefined;
  /** `payout`'s amount as the page writes it (V-6), when the body has one. */
  readonly payout?: string | undefined;
};

/** The bet the backend signed in `newRound`: base units and the currency. */
export type AuthorizedBet = {
  /** `newRound.betAmount`, base units. */
  readonly value: bigint;
  /** `newRound.currency`, the signed unit text. */
  readonly currency: string;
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
  /** Set for a one-step, two-option round only: the rest is not recomputed. */
  readonly coinFlip?: CoinFlipEvidence | undefined;
};

/** Coin Flip's one step: two options, one of which loses. */
const ONE_STEP_TWO_OPTIONS = [{ n: 2, k: 1 }] as const;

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
 * Only a one-step, two-option round (`coinFlip` set) goes on: it is `won` when
 * the pick is not the losing index, `lost` when it is, which equals its status
 * (a pick that is not a whole number in [0, 2) fails that comparison), and, for
 * `won` and `lost`, the payout follows from that outcome: 0 when the pick
 * loses, Coin Flip's schedule over `game.terms` and the bet when it survives,
 * written in the bet's decimals and currency and compared with the body's
 * `payout` (decided by the human, 2026-10-29, OQ-B9). The bet is the signed
 * `newRound`'s: the body's `bet` must equal its amount and currency, or the bet
 * comparisons fail and no payout is derived from it. For any other shape the
 * status and the payout are not recomputed (#290), and the result says so.
 */
export const checkSeedAndOutcome = (
  kernelVersion: number,
  evidence: OutcomeEvidence,
): Promise<KernelCheck> =>
  recompute(kernelVersion, async kernel => {
    const blockValue = decode("blockValue", evidence.blockValue);
    const secret = decode("roundSecret", evidence.roundSecret);
    const seed = await kernel.seed(blockValue, secret);
    const { coinFlip } = evidence;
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
    comparisons.unshift(compare("seed", values["seed"], evidence.seed));
    const losers = derived.map(step => step.losers);
    if (coinFlip === undefined) {
      return {
        comparisons,
        values,
        losers,
        note: "The status and the payout are not recomputed for this shape (#290).",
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
    comparisons.push(compare("status", outcome, evidence.status));
    // The body's bet is unauthenticated: it must equal the signed one in base
    // units and currency before the payout is computed from it (fail closed).
    const { bet, authorizedBet } = coinFlip;
    comparisons.push(
      compare(
        "bet amount",
        authorizedBet?.value.toString(),
        bet?.value.toString(),
      ),
      compare("bet currency", authorizedBet?.currency, bet?.currency),
    );
    const authentic =
      bet !== undefined &&
      authorizedBet !== undefined &&
      bet.value === authorizedBet.value &&
      bet.currency === authorizedBet.currency;
    const payout = payoutOf(
      kernel,
      outcome,
      authentic ? bet : undefined,
      coinFlip.payoutTerms,
    );
    const written =
      payout === undefined || !authentic
        ? undefined
        : formatAmount(payout, bet.decimals, bet.currency);
    comparisons.push(compare("payout", written, coinFlip.payout));
    return {
      comparisons,
      values: written === undefined ? values : { ...values, payout: written },
      losers,
    };
  });
