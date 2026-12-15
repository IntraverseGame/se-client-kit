// The bridge's side of the `reveal` capability (W-38, ADR-019): which result
// sent to a game that declared `reveal` begins a reveal, and what ends it. A
// reveal begins when a `won`, `lost`, or `canceled` Snapshot with a `roundId`
// is sent to the game, once per round, never for the Snapshot that answered the
// `hello` (the game did not see that round play). Several rounds' reveals may
// run at once: a game that declared `overlap` is given results of rounds in
// flight together (ADR-018). A reveal ends on the game's `revealed` naming its
// round, on a `revealed` with no round (every reveal ends), on the bridge's
// close or incompatibility, and, for a game that did not declare `overlap`, on
// a Snapshot of another round sent (that game plays one round at a time). The
// session holds each result meanwhile, each to its own deadline
// (reveal-hold.ts); the bridge only reports.

import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import type { GameCapability, RoundStatus } from "./controller-protocol.ts";

/** The statuses whose Snapshot a `reveal` game plays a reveal for. */
export const REVEALED_STATUSES: ReadonlySet<string> = new Set<RoundStatus>([
  "won",
  "lost",
  "canceled",
]);

// How many rounds whose reveal began are remembered, so a later copy of one
// begins none again: more than the most rounds a page keeps in flight (8).
const REMEMBERED = 32;

export type RevealOptions = {
  /** A reveal of `roundId`'s result began (a `reveal` game was sent it). */
  readonly onRevealing?: (roundId: string) => void;
  /** The reveal of `roundId` ended: `revealed`, another round, or the close. */
  readonly onRevealed?: (roundId: string) => void;
};

/**
 * What the UI's game mount takes of the reveal hold (ADR-019). `onReveal` hears
 * the rounds whose result is held while a game that declared `reveal` reveals
 * it, in the order their holds began, or an empty list when none is; a round's
 * hold ends on the game's `revealed` (naming it, or naming none), its own 10 s
 * deadline, another round for a game that plays one round at a time, or the
 * bridge's close. It is called on every change, before the UI gets the read
 * that carries the result. The bridge's own reveal hooks are the session's,
 * never the UI's (`never` here).
 */
export type RevealMountOptions = {
  readonly onRevealing?: never;
  readonly onRevealed?: never;
  readonly onReveal?: (held: readonly string[]) => void;
};

export type RevealFollower = {
  /**
   * After a compatible `hello`: whether the game declared `reveal` (and
   * `overlap`), and the Snapshot that answered the `hello`, if one did (it
   * begins no reveal).
   */
  readonly accepted: (
    capabilities: readonly GameCapability[],
    answered: ValidSnapshotV2 | undefined,
  ) => void;
  /** A Snapshot was sent to the game: reveals end, or one begins. */
  readonly sent: (snapshot: ValidSnapshotV2) => void;
  /** The game said `revealed`: for `roundId`, or, with none, for every round. */
  readonly revealed: (roundId?: string) => void;
  /** The bridge closed or found the game not compatible. */
  readonly end: () => void;
};

export const createRevealFollower = (
  options: RevealOptions,
): RevealFollower => {
  let reveals = false;
  let overlaps = false;
  // The rounds being revealed, in the order their reveals began.
  const revealing = new Set<string>();
  // The rounds whose result the game was sent, newest last.
  const begun = new Set<string>();

  const remember = (roundId: string): void => {
    begun.add(roundId);
    if (begun.size <= REMEMBERED) return;
    const [oldest] = begun;
    if (oldest !== undefined) begun.delete(oldest);
  };

  const endOne = (roundId: string): void => {
    if (!revealing.delete(roundId)) return;
    options.onRevealed?.(roundId);
  };

  const endWhere = (ends: (roundId: string) => boolean): void => {
    // Deleting the entry being visited is safe while iterating a Set.
    for (const roundId of revealing) if (ends(roundId)) endOne(roundId);
  };

  return Object.freeze({
    accepted: (capabilities, answered): void => {
      reveals = capabilities.includes("reveal");
      overlaps = capabilities.includes("overlap");
      if (answered === undefined) return;
      const { roundId, status } = answered;
      if (roundId !== undefined && REVEALED_STATUSES.has(status)) {
        remember(roundId);
      }
    },
    sent: (snapshot: ValidSnapshotV2): void => {
      if (!reveals) return;
      const { roundId, status } = snapshot;
      // A game that plays one round at a time moved on from every other.
      if (!overlaps) endWhere(each => each !== roundId);
      if (
        roundId === undefined ||
        !REVEALED_STATUSES.has(status) ||
        begun.has(roundId)
      ) {
        return;
      }
      remember(roundId);
      revealing.add(roundId);
      options.onRevealing?.(roundId);
    },
    revealed: (roundId?: string): void => {
      if (!reveals) return;
      if (roundId === undefined) endWhere(() => true);
      else endOne(roundId);
    },
    end: (): void => {
      endWhere(() => true);
    },
  });
};
