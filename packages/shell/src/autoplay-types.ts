// The types of autoplay (RFC-005 section 6, W-61; config rounds since RFC-010
// section D, ADR-027): what the player asks for, the strategy of a run of
// config rounds, why a run stops or does not begin, and the run's state as the
// UI reads it. The run is autoplay-run.ts's.

import type { Bet } from "./round-types.ts";

/**
 * The option a run of config rounds takes at each step (ADR-027): one fixed
 * option, its index in the step's options, or one drawn uniformly from the
 * step's legal options with the session's injected random source (W-83's
 * `seedRandom`; never `Math.random`, never the game).
 */
export type AutoplayOption =
  | { readonly kind: "fixed"; readonly option: number }
  | { readonly kind: "random" };

/**
 * The player's strategy for a run of config (`steps`) rounds, chosen in the
 * Wrapper's own autoplay dialog and held by the shell for the run (W-61's
 * "Config rounds", ADR-027). A game neither names, sees, nor changes it.
 */
export type AutoplayStrategy = {
  readonly option: AutoplayOption;
  /**
   * The step to cash out at: a whole number of at least 1, compared with the
   * Snapshot's `step` (the moves survived). The shell signs the cash-out once
   * the round reaches it; a step at or past the round's last means the run
   * plays every step, and the move that survives the last one wins the round.
   * There is no multiplier target (W-34).
   */
  readonly cashOutStep: number;
};

/** What the player asked for. */
export type AutoplayRequest = {
  /** How many rounds: a whole number of at least 1. */
  readonly count: number;
  /** The bet, the Snapshot's own `Amount` fields of the chosen option. */
  readonly bet: Bet;
  /** The least time, in milliseconds, a result shows before the next start. */
  readonly minIntervalMs: number;
  /**
   * The player's loss limit, "Stop if down by": base units of the bet's
   * currency, a decimal string above 0. No start goes that could take the run's
   * net loss past it.
   */
  readonly lossLimit?: string;
  /**
   * The player's win limit, "Stop if up by": base units of the bet's currency,
   * a decimal string above 0. The run stops once its net profit reaches it.
   */
  readonly winLimit?: string;
  /**
   * "Stop on any win": the run stops after a round that won, by the win limit's
   * measure: its payout above its bet, a `bigint` comparison in base units
   * (W-61, W-111's `stopOnWin`).
   */
  readonly stopOnWin?: boolean;
  /**
   * The strategy, for config (`steps`) rounds only: required for them, and
   * refused for book rounds (`strategy`).
   */
  readonly strategy?: AutoplayStrategy;
};

/** Why a run stopped (RFC-005 section 6). */
export type AutoplayStop =
  /** The player stopped it; the round in flight finishes. */
  | "player"
  /** Every round of the count was played. */
  | "count"
  /** The balance is below the bet. */
  | "balance"
  /** The latest Snapshot no longer offers the bet. */
  | "bet-not-offered"
  /** A typed error, the generic error, a void, or a refused start (W-42). */
  | "error"
  /** A connection problem (W-43). */
  | "connection"
  /** A Snapshot that failed validation (W-28). */
  | "rejected"
  /** The round ended other than `won` or `lost`. */
  | "round-ended"
  /** "Game not compatible" (W-38). */
  | "incompatible"
  /** A `playback` copy failed closed (W-55): the rounds cannot be seen. */
  | "playback-failed"
  /** The session changed (W-53). */
  | "session-changed"
  /** The session ended, or its token could not be refreshed (W-7). */
  | "session-ended"
  /** The signer lock was lost (W-14). */
  | "lock-lost"
  /** The page was hidden (RFC-005 Q3): a run never continues unattended. */
  | "hidden"
  /** The next start could take the net loss past the player's loss limit. */
  | "loss-limit"
  /** The run's net profit reached the player's win limit. */
  | "win-limit"
  /** The player asked to stop on any win, and a round paid above its bet. */
  | "win"
  /**
   * The strategy's option, or its cash-out, is not legal at the round's step
   * (W-23, W-24): nothing was signed for it, and the round waits for the player
   * (ADR-027).
   */
  | "not-legal"
  /**
   * A later Snapshot's autoplay policy no longer allows the run: it was
   * removed, or no longer offers the run's count, asks a longer interval, or
   * requires a loss limit the run does not have (W-61).
   */
  | "policy";

/** The stops the Wrapper reports: what only the page can see. */
export type AutoplayOutsideStop = Extract<AutoplayStop, "player" | "hidden">;

/** Why a run did not begin: nothing was sent. */
export type AutoplayRefusal =
  /**
   * The count or the interval is not a whole number in range, a limit is not
   * base units above 0, or `stopOnWin` is not a boolean.
   */
  | "invalid-request"
  /** The loss limit is below the bet: no round of the run could start. */
  | "loss-limit"
  /**
   * The strategy does not fit the latest Snapshot's rounds: config (`steps`)
   * rounds without one, or with an option or cash-out step that is not a whole
   * number in range, or book (`playback`) rounds with one (ADR-027).
   */
  | "strategy"
  /**
   * The latest Snapshot's autoplay policy does not allow the run: there is no
   * Snapshot, it has none (autoplay off), or does not offer the count, asks a
   * longer interval, or requires a loss limit the request does not have
   * (W-61).
   */
  | "policy"
  /** A run is already going, or a round is open. */
  | "busy"
  /** The balance is below the bet. */
  | "balance"
  /** The latest Snapshot does not offer the bet. */
  | "bet-not-offered"
  /** The session ended or changed. */
  | "closed";

export type AutoplayState =
  /** No run yet. */
  | { readonly kind: "idle" }
  /** `left` starts are still to come, the one in flight not counted. */
  | {
      readonly kind: "running";
      readonly count: number;
      readonly left: number;
    }
  | {
      readonly kind: "stopped";
      readonly reason: AutoplayStop;
      /** How many starts the run sent. */
      readonly started: number;
    };

export type AutoplayBegin =
  | { readonly ok: true }
  | { readonly ok: false; readonly refusal: AutoplayRefusal };

/** The largest count and interval a run takes. */
export const AUTOPLAY_MAX_COUNT = 1000;
export const AUTOPLAY_MAX_INTERVAL_MS = 600_000;
