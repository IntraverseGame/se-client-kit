// What the vertical controller adds to the bar's options and state (W-104):
// that the bar stands as the column, the game's offer of several rounds from
// one press, and the start intent's count. Kept apart from
// view-options.ts and wrapper-state.ts, which hold the bar's own.

import type { ShownAmount } from "./round-input.ts";

/** A game's offer of several rounds from one press (the `hello`'s `multiBet`). */
export type MultiOffer = {
  /** What a round is in the game: a name the Wrapper has its own word for. */
  readonly unit: string;
  /** The numbers of rounds offered, ascending. */
  readonly counts: readonly number[];
};

/** The controller variants' additions to the view's options. */
export type ColumnOptions = {
  /** The bar stands as the vertical controller (bar-parts.ts). */
  readonly vertical?: boolean;
  /** The bar uses the split controller. */
  readonly split?: boolean;
  /** The game's offer of several rounds from one press (multi-bet.ts). */
  readonly multi?: MultiOffer;
  /**
   * Trouble shows (a refusal, no response, offline; render.ts): a press starts
   * one round, and no higher count is offered meanwhile.
   */
  readonly troubled?: boolean;
};

/** The game's asks of the layout, kept in the Wrapper's state. */
export type GameAsked = {
  /** `inset`: the game draws under the bar (RFC-005, W-38). */
  readonly gameInset?: true;
  /** The game's chosen controller, or hidden while waiting for `hello`. */
  readonly controller?: "pending" | "vertical" | "vertical-overlay" | "split";
  /** The game's `multiBet`, as its accepted `hello` gave it. */
  readonly multiBet?: MultiOffer;
};

/**
 * Starts a round; with a `grantId` it is a free bet at the grant's stake
 * (W-74); with a `count` above 1, that many rounds of the bet, each its own
 * start, no two less than the bets' throttle apart (W-100). `batch` labels each
 * start of one such press, so their results add up (W-104).
 */
export type StartIntent = (
  bet: ShownAmount,
  grantId?: string,
  count?: number,
  batch?: string,
) => void;
