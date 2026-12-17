// Autoplay as the UI holds it (W-61, RFC-010 sections B and D): what the
// player sets for a run (the limits, "Stop on any win", and, for config rounds,
// the strategy), what beginning one answers, and the popover's view of it.

import type { AutoplayStrategy } from "@intraverse/se-client-shell";

/**
 * What the player set for a run (W-61): the limits in base units of the bet's
 * currency, "Stop on any win", and a config round's strategy (RFC-010 D).
 */
export type AutoplayLimits = {
  /** "Stop if down by". */
  readonly lossLimit?: string;
  /** "Stop if up by": on the run's net profit. */
  readonly winLimit?: string;
  /** "Stop on any win": after a round that pays more than its bet. */
  readonly stopOnWin?: boolean;
  /** For config (`steps`) rounds only: the option and the cash-out step. */
  readonly strategy?: AutoplayStrategy;
};

/**
 * The config rounds' shape the strategy picker offers (RFC-010 D): the smallest
 * `optionCount` of their steps, and how many steps they have.
 */
export type StrategyShape = {
  readonly options: number;
  readonly steps: number;
};

/** What beginning a run answered the popover (W-61). */
export type AutoplayAnswer =
  | "begun"
  /** No loss limit where the rule requires one: nothing was sent. */
  | "loss-limit-required"
  /** The loss limit is below the bet: nothing was sent. */
  | "loss-limit-below-bet"
  /** Refused otherwise: shown as the generic error. */
  | "refused";

/**
 * What the player set that stopped the last run (W-61): a limit, "Stop on any
 * win" (`win`), or the strategy, whose next step was not open (`not-legal`).
 */
export type AutoplayLimitStop =
  | "loss-limit"
  | "win-limit"
  | "win"
  | "not-legal";

/** What the player set in the popover, kept in memory while the session lasts. */
export type AutoplayDraft = {
  readonly loss: string;
  readonly win: string;
  readonly stopOnWin?: boolean;
  /** The picker's choice: `random`, or a fixed option's index as text. */
  readonly pick?: string;
  /** The cash-out step as text. */
  readonly cashOut?: string;
};

/**
 * Autoplay as the bar shows it (W-61): the rule's counts, whether it requires a
 * loss limit, the run, and the limit that stopped the last run.
 */
export type AutoplayView = {
  readonly counts: readonly number[];
  /** The run cannot begin without a loss limit. */
  readonly requireLossLimit: boolean;
  /** Config rounds: the run needs a strategy, picked from this shape. */
  readonly strategy?: StrategyShape;
  /** A run goes: `left` starts are still to come. */
  readonly run?: { readonly left: number };
  /** The player's limit stopped the last run; cleared by the next start. */
  readonly limitStop?: AutoplayLimitStop;
  /** The limit fields' text as the player left it, in memory only. */
  readonly draft: () => AutoplayDraft;
  readonly keepDraft: (draft: AutoplayDraft) => void;
};
