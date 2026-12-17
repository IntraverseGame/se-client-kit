// Autoplay's run limits (W-61): the run's net, its rounds' payouts less their
// bets, in `bigint` base units of the bet's currency (W-34), and the player's
// loss and win limits on it. No start goes that could take the net loss past
// the loss limit (never an overshoot; reaching it exactly is allowed), and the
// run stops once the net profit reaches the win limit (the net, never one
// round's payout). The net lives in memory with the run: it is never stored,
// logged, or sent.

import { type Amount, baseUnits, payoutUnits } from "./autoplay-bet.ts";
import {
  AUTOPLAY_MAX_COUNT,
  AUTOPLAY_MAX_INTERVAL_MS,
  type AutoplayRequest,
  type AutoplayStop,
} from "./autoplay-types.ts";

/** The player's limits, read: absent, or base units above 0. */
export type RunLimits = {
  readonly loss?: bigint;
  readonly win?: bigint;
};

/** A limit's base units: absent, or a whole number above 0; else `null`. */
const limitOf = (value: string | undefined): bigint | undefined | null => {
  if (value === undefined) return undefined;
  const units = baseUnits({ value });
  return units === undefined || units === 0n ? null : units;
};

/** The request's limits, or `undefined` when one is not base units above 0. */
export const readLimits = (request: AutoplayRequest): RunLimits | undefined => {
  const loss = limitOf(request.lossLimit);
  const win = limitOf(request.winLimit);
  if (loss === null || win === null) return undefined;
  return {
    ...(loss === undefined ? {} : { loss }),
    ...(win === undefined ? {} : { win }),
  };
};

const isWhole = (value: number, low: number, high: number): boolean =>
  Number.isSafeInteger(value) && value >= low && value <= high;

/**
 * The request's limits when the whole request is valid (a count of 1 to 1000
 * and an interval of 0 to 600 000 ms, whole, and its limits as `readLimits`
 * reads them); else `undefined`.
 */
export const readRequest = (request: AutoplayRequest): RunLimits | undefined =>
  isWhole(request.count, 1, AUTOPLAY_MAX_COUNT) &&
  isWhole(request.minIntervalMs, 0, AUTOPLAY_MAX_INTERVAL_MS) &&
  (request.stopOnWin === undefined || typeof request.stopOnWin === "boolean")
    ? readLimits(request)
    : undefined;

/**
 * Whether the loss limit leaves room for even one round at `amount`; never for
 * a bet whose base units do not parse (fail closed).
 */
export const roomFor = (limits: RunLimits, amount: Amount): boolean => {
  const need = baseUnits(amount);
  return (
    need !== undefined && (limits.loss === undefined || need <= limits.loss)
  );
};

export type RunNet = {
  /** A new run with these limits: the net starts from 0. */
  readonly reset: (limits: RunLimits) => void;
  /**
   * The stop before a start at `amount`, if any: a limit, or `error` for a bet
   * whose base units do not parse (fail closed).
   */
  readonly stopBefore: (
    amount: Amount,
  ) => Extract<AutoplayStop, "loss-limit" | "win-limit" | "error"> | undefined;
  /**
   * A start at `amount` went: its bet counts against the net. A bet that does
   * not parse is never counted (`stopBefore` stopped the run before it).
   */
  /** The net profit reached the win limit: no amount of the bet is needed. */
  readonly winReached: () => boolean;
  readonly staked: (amount: Amount) => void;
  /**
   * The round's result: its payout counts for the net, once per start however
   * often it is read. `false` when the payout is not readable in the bet's
   * currency (the run fails closed).
   */
  readonly credit: (result: { readonly payout?: Amount }) => boolean;
  /**
   * The last round counted was a win by the win limit's measure: its payout
   * above its bet (`stopOnWin`, W-61).
   */
  readonly won: () => boolean;
};

export const createRunNet = (): RunNet => {
  let net = 0n;
  let limits: RunLimits = {};
  let last: Amount | undefined;
  // The last start's result was counted: never counted twice.
  let counted = false;
  let won = false;
  return Object.freeze({
    reset: (next: RunLimits): void => {
      net = 0n;
      limits = next;
      last = undefined;
      counted = false;
      won = false;
    },
    stopBefore: (amount: Amount) => {
      const need = baseUnits(amount);
      if (need === undefined) return "error";
      if (limits.win !== undefined && net >= limits.win) return "win-limit";
      // The start goes only if losing its whole bet keeps the net loss within
      // the limit.
      return limits.loss !== undefined && -net + need > limits.loss
        ? "loss-limit"
        : undefined;
    },
    winReached: (): boolean => limits.win !== undefined && net >= limits.win,
    staked: (amount: Amount): void => {
      const need = baseUnits(amount);
      if (need === undefined) return;
      net -= need;
      last = amount;
      counted = false;
      won = false;
    },
    credit: (result: { readonly payout?: Amount }): boolean => {
      if (counted) return true;
      if (last === undefined) return false;
      const credited = payoutUnits(result, last);
      // `staked` counted the bet only when its base units parse.
      const bet = baseUnits(last);
      if (credited === undefined || bet === undefined) return false;
      net += credited;
      counted = true;
      won = credited > bet;
      return true;
    },
    won: (): boolean => won,
  });
};
