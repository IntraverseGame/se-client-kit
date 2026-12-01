// Check 7's amounts (specs/verify-page.md, V-12 item 7): the bet and payout
// comparisons of a round that pays, and the status and payout of a round of
// another shape than Coin Flip's over its signed path (#290).

import { PAYOUT_COMPARISON, STATUS_COMPARISON } from "./check-result.ts";
import { compare, type EndedStatus } from "./fairness-checks.ts";
import type { Kernel } from "./kernels.ts";
import { MESSAGES as M } from "./messages.ts";
import { kernelTermsOf } from "./outcome-payout.ts";
import type { BetEvidence, PayoutTermsEvidence } from "./round-evidence.ts";
import type { StepsEnd, StepsRound } from "./steps-end.ts";
import { formatAmount } from "./verify-amount.ts";

/** What a round's payout is computed from, and compared with. */
export type AmountEvidence = {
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

/**
 * What a round of another shape is recomputed for over its signed path (#290):
 * how the signed actions end it, and the payout that gives.
 */
export type StepsEvidence = AmountEvidence & StepsRound;

/** The bet the backend signed in `newRound`: base units and the currency. */
export type AuthorizedBet = {
  /** `newRound.betAmount`, base units. */
  readonly value: bigint;
  /** `newRound.currency`, the signed unit text. */
  readonly currency: string;
};

/**
 * The bet and payout comparisons of a round that pays. The body's bet is
 * unauthenticated: it must equal the signed one in base units and currency
 * before the payout is computed from it (fail closed). `payout` is given that
 * bet; its amount is written in the bet's decimals and currency and compared
 * with the body's.
 */
export const settle = (
  amounts: AmountEvidence,
  payout: (bet: BetEvidence) => bigint | undefined,
) => {
  const { bet, authorizedBet } = amounts;
  const authentic =
    bet !== undefined &&
    authorizedBet !== undefined &&
    bet.value === authorizedBet.value &&
    bet.currency === authorizedBet.currency
      ? bet
      : undefined;
  const value = authentic === undefined ? undefined : payout(authentic);
  const written =
    value === undefined || authentic === undefined
      ? undefined
      : formatAmount(value, authentic.decimals, authentic.currency);
  return {
    comparisons: [
      compare(
        "bet amount",
        authorizedBet?.value.toString(),
        bet?.value.toString(),
      ),
      compare("bet currency", authorizedBet?.currency, bet?.currency),
      compare(PAYOUT_COMPARISON, written, amounts.payout),
    ],
    value,
    written,
  };
};

/**
 * The status and the payout of a round of another shape over its signed path
 * (#290, V-12 item 7), from how the actions end it, or `undefined` when they
 * end it in a way the sources do not cover. A cancel has a status and no
 * payout; a losing pick pays 0; a cash-out, a surviving last pick, and a time
 * limit after a surviving pick pay the schedule's payout after the survived
 * nodes, and at the time limit the status follows it against the bet.
 */
export const settleSteps = (
  kernel: Kernel,
  steps: StepsEvidence,
  end: StepsEnd,
  status: EndedStatus,
) => {
  if (end.kind === "canceled") {
    return {
      comparisons: [compare(STATUS_COMPARISON, "canceled", status)],
      values: {},
    };
  }
  const { comparisons, value, written } = settle(steps, bet => {
    if (end.kind === "lost") return 0n;
    const { payoutTerms } = steps;
    if (payoutTerms === undefined) return;
    const path = steps.picks.slice(0, end.survived).map(pick => pick.node);
    const schedule = kernel.stepsPayout(
      { nodes: steps.terms, ...kernelTermsOf(payoutTerms) },
      path,
      bet.value,
    );
    return schedule[end.survived - 1]?.payout;
  });
  // The end gives the status; only a time limit reads the payout against the
  // bet, which is the signed one whenever a payout was computed.
  const atTime: EndedStatus | undefined =
    value === undefined || steps.bet === undefined
      ? undefined
      : value < steps.bet.value
        ? "lost"
        : "won";
  const recomputed: EndedStatus | undefined =
    end.kind === "lost" ? "lost" : end.byTime ? atTime : "won";
  return {
    comparisons: [
      compare(STATUS_COMPARISON, recomputed, status),
      ...comparisons,
    ],
    values: written === undefined ? {} : { payout: written },
    note: M["payout.isFull"],
  };
};
