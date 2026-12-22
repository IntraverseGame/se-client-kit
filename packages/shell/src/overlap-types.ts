// The types of the rounds the session holds with overlap (session-overlap.ts;
// W-100, RFC-011, ADR-018).

import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import type { ControllerBridge } from "./controller-bridge.ts";
import type { GameCapability } from "./controller-protocol.ts";
import type { RoundResult, RoundState, SessionRound } from "./session-round.ts";

/** A bet's place in bet order. */
export type BetTicket = {
  /** The bet's round is held: the session follows it by its round id. */
  readonly hold: (flow: SessionRound) => void;
  /** The start's call settled, whatever it answered. */
  readonly done: () => void;
  /**
   * The bet's round is the page's newest (RFC-011 section B): the last in bet
   * order among the rounds the page holds. A later bet not yet answered does
   * not count; a later round that has ended does. Always `true` with no
   * overlap.
   */
  readonly newest: () => boolean;
};

export type OverlapHost = {
  readonly bridge: () => ControllerBridge | undefined;
  /** The session ended or changed: nothing more is given. */
  readonly closed: () => boolean;
  /** The session's rounds are book rounds (`playback`). */
  readonly playback: () => boolean;
  /**
   * The evidence store keeps several records open (`setOpenRounds`): without
   * it, overlap stays off, failing safe (the depth is 1).
   */
  readonly keepsMany: () => boolean;
};

export type Overlap = {
  /** The game's accepted `hello` declared these capabilities. */
  readonly capable: (capabilities: readonly GameCapability[]) => void;
  /**
   * Fixes the depth after the game's accepted `hello` (the `rounds` message
   * carries it): `OVERLAP_MAX_DEPTH` for a book session whose game declared
   * `overlap` and whose evidence store has `setOpenRounds`, 1 otherwise. A
   * later call gives the same depth. It gives the game nothing: the caller
   * pumps once the `rounds` message went, so a copy never goes before it.
   */
  readonly fix: () => number;
  /** The depth: 1 until it is fixed. */
  readonly depth: () => number;
  /** Whether rounds overlap on this page (the depth is above 1). */
  readonly on: () => boolean;
  /**
   * A bet is about to be sent; `batch`, the caller's label of its press, is
   * given back with its round's result (`RoundState.batch`).
   */
  readonly bet: (batch?: string) => BetTicket;
  /** The session's round: the held round last in bet order. */
  readonly last: () => SessionRound | undefined;
  /** The held round `roundId` names, if the session holds it. */
  readonly of: (roundId: string | undefined) => SessionRound | undefined;
  /** How many rounds are in flight (bets sent and not yet ended). */
  readonly inFlight: () => number;
  /**
   * The places of the depth taken (RFC-011 section H): the rounds in flight,
   * the ended ones still queued, and the released results not yet shown.
   */
  readonly taken: () => number;
  /** The places of the depth still free: the depth less `taken()`, never below 0. */
  readonly places: () => number;
  /**
   * A bet would find no place: every place of the depth is taken, or, for a
   * free bet, a round is in flight.
   */
  readonly full: (free: boolean) => boolean;
  /** The ids of the held rounds in flight, in bet order. */
  readonly ids: () => readonly string[];
  /** A round may have ended or changed: release and give what is due. */
  readonly pump: () => void;
  /** A round's state for the UI: its result only once it is released. */
  readonly round: (flow: SessionRound) => RoundState;
  /**
   * Whether the game's hand-off of `snapshot` is overlap's: it then gives the
   * copies itself, in bet order. Always `false` without overlap, and when no
   * round waits to be released.
   */
  readonly routed: (snapshot: ValidSnapshotV2) => boolean;
  /**
   * A Snapshot that shows a held round over before its result is released
   * (RFC-011 section F): the round's latest copy that had not ended, which the
   * UI is shown in its place. `undefined` for any other Snapshot, and always
   * without overlap.
   */
  readonly heldBack: (snapshot: ValidSnapshotV2) => ValidSnapshotV2 | undefined;
  readonly onResult: (listener: (result: RoundResult) => void) => () => void;
  /** Told once, when the game's `hello` fixed the depth. */
  readonly onDepth: (listener: (depth: number) => void) => () => void;
  /** The rounds in flight, for `PlaySession.inFlight`. */
  readonly flight: () => {
    readonly count: number;
    readonly roundIds: readonly string[];
  };
  /**
   * The round's result has not shown yet (RFC-011 section H): it waits to be
   * released, or it was released and the UI has not said it showed it.
   */
  readonly waiting: (roundId: string) => boolean;
  /** The UI showed the round's result: its record may leave. */
  readonly shown: (roundId: string) => void;
};
