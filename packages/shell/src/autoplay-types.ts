// The types of autoplay (RFC-005 section 6, W-61): what the player asks for,
// why a run stops or does not begin, and the run's state as the UI reads it.
// The run is autoplay-run.ts's.

import type { Bet } from "./round-types.ts";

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
   * The count or the interval is not a whole number in range, or a limit is not
   * base units above 0.
   */
  | "invalid-request"
  /** The loss limit is below the bet: no round of the run could start. */
  | "loss-limit"
  /** The session's rounds are not book rounds (`playback`). */
  | "not-book"
  /**
   * The latest Snapshot's autoplay policy does not allow the run: it has none
   * (autoplay off), or does not offer the count, asks a longer interval, or
   * requires a loss limit the request does not have (W-61).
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
