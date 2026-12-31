// The types of the session's read side (session-reads.ts): what it is given,
// and what it gives the session. No type here holds a key or a token.

import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import type { ControllerBridge } from "./controller-bridge.ts";
import type { Overlap } from "./overlap-types.ts";
import type { Before } from "./session-answers.ts";
import type { SessionChange } from "./session-presentation.ts";
import type { RoundState, SessionRound } from "./session-round.ts";
import type { SessionRead } from "./session-types.ts";
import type { SnapshotReader } from "./snapshot-read.ts";

export type SessionReadsHost = {
  /** Whether the mounted game declared `reveal`. */
  readonly reveals: () => boolean;
  readonly reader: SnapshotReader;
  /** Called once, when a Snapshot changes the session (W-53). */
  readonly onChange: () => void;
  /** The session's round (the held round last in bet order), if any. */
  readonly current: () => SessionRound | undefined;
  /**
   * Overlap's view of the held rounds (session-overlap.ts), when the session
   * has one: the round a round id names (`of`), whether overlap gives the game
   * a Snapshot's copies itself (`routed`), the UI's state of a round (`round`),
   * and the copy the UI is shown of a held round's ended Snapshot before its
   * release (`heldBack`). Without it, the session's round alone is held.
   */
  readonly overlap?: Pick<
    Overlap,
    "of" | "on" | "routed" | "round" | "heldBack"
  >;
  /** The game's bridge, once mounted. */
  readonly bridge: () => ControllerBridge | undefined;
  readonly ended: () => boolean;
  /** The session's clock, for W-86's background read. */
  readonly clock: {
    readonly setTimeout: (callback: () => void, ms: number) => unknown;
  };
  /** Hands the background read's answer to the UI (W-86). */
  readonly answer: (read: SessionRead) => void;
};

export type SessionReads = {
  /**
   * Lets the current round's checks, and the game, see a validated Snapshot,
   * and resolves with the Snapshot the UI is given, or `undefined` when it
   * changed the session (W-53) and was not read in.
   */
  readonly see: (
    snapshot: ValidSnapshotV2,
  ) => Promise<ValidSnapshotV2 | undefined>;
  /** An action's answer: its new failure, or the round's latest Snapshot. */
  readonly settle: (flow: SessionRound, before: Before) => SessionRead;
  /** The session's Snapshot read (`PlaySession.read`). */
  readonly read: () => Promise<SessionRead>;
  /** Whether the round the session holds is still open (`round-exists`). */
  readonly holdsOpenRound: () => boolean;
  /**
   * The session's W-53 guard: whether a Snapshot may be read in. The first one
   * it refuses changes the session, for good.
   */
  readonly admit: (snapshot: ValidSnapshotV2) => boolean;
  /** Whether a Snapshot changed the session (W-53). */
  readonly changed: () => boolean;
  /** The read-only state of the current round (`PlaySession.round`). */
  readonly round: () => RoundState | undefined;
  /** The game's copy at its mount, if W-38's hold gives it now. */
  readonly atMount: () => ValidSnapshotV2 | undefined;
  /** What a changed session kept: the four fields' first and changed values. */
  readonly change: () => SessionChange | undefined;
  /** The session's presentation, from its first validated Snapshot (W-53). */
  readonly presentation: () => ValidSnapshotV2["presentation"] | undefined;
  /**
   * After a start: when its book round's result came from the start's answer
   * (W-86), reads the Snapshot in the background until the round shows over
   * (session-follow.ts). Nothing otherwise.
   */
  readonly follow: (flow: SessionRound) => void;
  /**
   * The shell's own `over()` of the round `roundId` when the session holds it
   * (W-86: also true from a book start's answer).
   */
  readonly roundEarly: (
    roundId: string | undefined,
  ) => NonNullable<ReturnType<SessionRound["result"]>>["payout"] | undefined;
};
