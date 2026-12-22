// The vocabulary of the controller protocol `se.controller/1` (W-38): its
// name, the presentations, the round statuses, and the closed list of
// capabilities a game may declare in its `hello`. The messages that use it are
// in `controller-protocol.ts`, which re-exports it.

/** The protocol's name and version, carried by every message. */
export const CONTROLLER_SCHEMA = "se.controller/1";

/** A presentation the game can declare (the Snapshot schema's list). */
export type Presentation = "steps" | "playback";

/** A round status the game can declare (the Snapshot schema's list). */
export type RoundStatus =
  | "idle"
  | "starting"
  | "active"
  | "resolving"
  | "won"
  | "lost"
  | "canceled";

export const PRESENTATIONS: ReadonlySet<string> = new Set<Presentation>([
  "steps",
  "playback",
]);

/** Every status, in the schema's order. A game must declare all seven. */
export const ROUND_STATUSES: readonly RoundStatus[] = Object.freeze([
  "idle",
  "starting",
  "active",
  "resolving",
  "won",
  "lost",
  "canceled",
] as const);

export const STATUSES: ReadonlySet<string> = new Set(ROUND_STATUSES);

/**
 * A capability a game may declare in its `hello` (RFC-005, W-38): a closed list
 * that grows only with the spec. `inset`: the game draws its scene under the
 * Wrapper's bar and keeps its own interface above the band the `layout` message
 * names. `turbo` (RFC-010, ADR-017): the game honours the player's turbo
 * switch, which the `settings` message carries. `overlap` (RFC-011, ADR-018):
 * the game can be given book rounds back to back, keys its playback by
 * `roundId`, and compares `version` only within one round; the `rounds` message
 * acknowledges it. `reveal` (ADR-019): the game plays each result's reveal and
 * says when it is done (`revealed`); until then, or the Wrapper's 10 s
 * deadline, the Wrapper holds that result in its bar. `sound`: the game owns
 * its audio playback and honours the `sound` message's effective audibility
 * (the Wrapper's speaker preference and page visibility); it is muted until the
 * first one.
 */
export type GameCapability = "inset" | "turbo" | "overlap" | "reveal" | "sound";

export const CAPABILITIES: ReadonlySet<string> = new Set<GameCapability>([
  "inset",
  "turbo",
  "overlap",
  "reveal",
  "sound",
]);

/** A game's offer of several rounds from one press of the start. */
export type MultiBet = {
  /** 1 to 32 characters from `[a-z0-9-]`; an unknown name means "rounds". */
  readonly unit: string;
  /** 2 to 6 whole numbers from 1 to 100, strictly ascending. */
  readonly counts: readonly number[];
};

/** What a `hello` may ask for beside its capabilities; each is optional. */
export type HelloAsks = {
  /**
   * The controller the game asks the Wrapper for, a name of 1 to 32 characters
   * from `[a-z0-9-]`. An open name, not a closed list: a well-formed name this
   * Wrapper does not know is accepted and means the default controller; one
   * that is not well formed fails the `hello`.
   */
  readonly controller?: string;
  /**
   * The game plays several rounds from one press: `unit` names what a round is
   * in the game (an open name, as `controller` is) and `counts` are the numbers
   * of rounds it offers.
   */
  readonly multiBet?: MultiBet;
};
