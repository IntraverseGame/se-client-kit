// What a granted game is sent of the round's money and the session's policy
// (W-107, ADR-022), as pure functions of the UI's state: the stake ladder, the
// armed stake, the payout, and the banked amount, each an amount of base units
// as a string with the Wrapper's own `formatted` text; never the balance, never
// a JavaScript `number` for money. The bridge checks the shape and sends only a
// change.

import {
  autoplayPolicyOf,
  type GameAutoplayPolicy,
  type Money,
  type Status,
} from "@intraverse/se-client-shell";

import { betChoice, unitsOf } from "./bet-options.ts";
import type { ShownAmount, SnapshotInput } from "./round-input.ts";
import type { WrapperState } from "./wrapper-state.ts";

type Amount = Money["stakes"][number];

const amountOf = (shown: ShownAmount): Amount => ({
  value: shown.value,
  formatted: shown.formatted,
});

/**
 * The ladder W-31's stepper draws from (the Snapshot's suggested bets within
 * `minBet` and `maxBet`, with `defaultBet`), ascending as `bigint`s and
 * uncapped by the balance: a start above it is answered `insufficient`.
 */
export const ladderOf = (snapshot: SnapshotInput): readonly Amount[] =>
  betChoice(snapshot.bet)
    .options.map(option => option.amount)
    .toSorted((a, b) => {
      const left = unitsOf(a) ?? 0n;
      const right = unitsOf(b) ?? 0n;
      return left < right ? -1 : left > right ? 1 : 0;
    })
    .map(amount => amountOf(amount));

/** The ladder's amount of `value` (base units), as the bar shows it. */
export const ladderAmount = (
  snapshot: SnapshotInput,
  value: string,
): ShownAmount | undefined =>
  betChoice(snapshot.bet).options.find(option => option.amount.value === value)
    ?.amount;

/**
 * `money` for the Snapshot shown, with the stake the game armed (`armed`, base
 * units), or the session's `defaultBet` until it arms one; the armed stake's
 * text is the ladder's.
 */
export const moneyOf = (snapshot: SnapshotInput, armed?: string): Money => {
  const stakes = ladderOf(snapshot);
  const value = armed ?? snapshot.bet.defaultBet.value;
  const shown =
    stakes.find(stake => stake.value === value) ??
    (value === snapshot.bet.defaultBet.value
      ? amountOf(snapshot.bet.defaultBet)
      : undefined);
  return {
    stakes,
    armed: shown ?? null,
    payout:
      snapshot.payout !== undefined &&
      (snapshot.status === "won" || snapshot.status === "lost")
        ? amountOf(snapshot.payout)
        : null,
    banked:
      snapshot.bankedAmount === undefined
        ? null
        : amountOf(snapshot.bankedAmount),
  };
};

/**
 * `autoplayPolicy` (W-107, W-112): the policy's counts and its loss-limit rule,
 * or `null` counts when autoplay is off (no policy, a free bet armed, or a
 * steps round without the configuration's `stepsAutoplay`).
 */
export const policyOf = (
  snapshot: SnapshotInput | undefined,
  freeBetArmed: boolean,
  stepsAutoplay: boolean,
): GameAutoplayPolicy => {
  const policy = freeBetArmed
    ? undefined
    : autoplayPolicyOf(snapshot, stepsAutoplay);
  return policy === undefined
    ? { counts: null, requireLossLimit: false }
    : { counts: policy.counts, requireLossLimit: policy.requireLossLimit };
};

/**
 * The non-blocking status a game with `toasts: "game"` shows (W-107): a run of
 * autoplay, a round being prepared or checked, or settled; else `none`. Never
 * `unconfirmed` or `offline`, which the Wrapper always shows itself.
 */
export const statusOf = (state: WrapperState, running: boolean): Status => {
  const { snapshot, check } = state;
  if (running) return "autoplay";
  if (
    snapshot?.status === "starting" ||
    (snapshot?.status === "active" && check?.verdict === "checking")
  ) {
    return "preparing";
  }
  return snapshot?.status === "resolving" ? "settling" : "none";
};
