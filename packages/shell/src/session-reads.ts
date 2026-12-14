// The session's read side (W-28, W-35, W-42): what the UI and the game
// are shown of the Snapshots read and of the round flow's answers, and whether
// the held round is still open (`round-exists`). The game gets only what
// W-38's hold allows (game-hold.ts). A Snapshot that changes the
// session (W-53) is not read in; then every read answers `session-changed`.
// Answers are validated Snapshots, typed errors, or closed codes; no logs.

import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import type { ControllerBridge } from "./controller-bridge.ts";
import { givenToGame } from "./game-hold.ts";
import {
  beforeOf,
  type Before,
  CHANGED,
  ENDED,
  FRESH,
  isOfRound,
  readOfError,
  refused,
} from "./session-answers.ts";
import { createFollower } from "./session-follow.ts";
import {
  createPresentationGuard,
  type SessionChange,
} from "./session-presentation.ts";
import {
  type RoundState,
  roundStateOf,
  type SessionRound,
} from "./session-round.ts";
import type { SessionRead } from "./session-types.ts";
import {
  createSnapshotReader,
  type SnapshotRead,
  type SnapshotReader,
} from "./snapshot-read.ts";

// Re-exported for the modules that read them from here.
export {
  beforeOf,
  CHANGED,
  createSnapshotReader,
  ENDED,
  FRESH,
  isOfRound,
  readOfError,
  refused,
};
export type { Before };

/** The validated Snapshot a read carries: its own, or a problem's embedded one. */
const snapshotOfRead = (read: SnapshotRead): ValidSnapshotV2 | undefined => {
  if (read.kind === "snapshot") return read.snapshot;
  return read.kind === "problem" ? read.problem.snapshot : undefined;
};

export type SessionReadsHost = {
  readonly reader: SnapshotReader;
  /** Called once, when a Snapshot changes the session (W-53). */
  readonly onChange: () => void;
  /** The session's round (the held round last in bet order), if any. */
  readonly current: () => SessionRound | undefined;
  /**
   * The held round `roundId` names (RFC-011 section D); the session's round
   * when it is that one, without it.
   */
  readonly held?: (roundId: string | undefined) => SessionRound | undefined;
  /**
   * Whether overlap gives the game this Snapshot's copies itself, in bet order
   * (session-overlap.ts); never without it.
   */
  readonly routed?: (snapshot: ValidSnapshotV2) => boolean;
  /** The UI's state of a held round (`roundStateOf` without it). */
  readonly stateOf?: (flow: SessionRound) => RoundState;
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

export const createSessionReads = (host: SessionReadsHost): SessionReads => {
  const { reader, current, ended } = host;
  const guard = createPresentationGuard();
  const changed = (): boolean => guard.change() !== undefined;
  const admit = (snapshot: ValidSnapshotV2): boolean => {
    if (guard.admit(snapshot)) return true;
    if (guard.change() !== undefined) host.onChange();
    return false;
  };
  // The latest validated Snapshot the round guard saw, of any round.
  let shown: ValidSnapshotV2 | undefined;

  // Shows a Snapshot to the round guard, and to the game unless W-38's hold
  // keeps it (the hand-off that made the round `ready` is the release).
  const show = (snapshot: ValidSnapshotV2): ValidSnapshotV2 => {
    shown = snapshot;
    const bridge = host.bridge();
    if (
      bridge !== undefined &&
      host.routed?.(snapshot) !== true &&
      givenToGame(snapshot, current())
    ) {
      bridge.sendSnapshot(snapshot);
    }
    return snapshot;
  };

  // When observing the read led to a newer Snapshot of the round (by
  // `version`: the answer to the W-16 resend the read caused), the UI and the
  // game are shown that one, never the read's older one.
  const see = async (
    snapshot: ValidSnapshotV2,
  ): Promise<ValidSnapshotV2 | undefined> => {
    // W-53 before the round's own rules (W-52, W-84).
    if (!admit(snapshot)) return undefined;
    // Observed only by the held round it names (RFC-011 section D).
    const roundId = snapshot.status === "idle" ? undefined : snapshot.roundId;
    const flow =
      host.held?.(roundId) ??
      (roundId !== undefined && current()?.roundId === roundId
        ? current()
        : undefined);
    if (flow !== undefined) await flow.observe(snapshot);
    // The session's round now: a start may have made another one current while
    // this read was observed, and its hold decides.
    const now = current();
    if (now === undefined) return show(snapshot);
    if (
      now === flow &&
      isOfRound(snapshot, now.roundId) &&
      now.latest().version > snapshot.version
    ) {
      return show(now.latest());
    }
    return show(snapshot);
  };

  // The session's read; `of`, for W-86's background read of that round.
  const readFor = async (of?: SessionRound): Promise<SessionRead> => {
    if (ended()) return ENDED;
    // A changed session reads nothing more (W-53).
    if (changed()) return CHANGED;
    const outcome = await reader.read();
    const seen = snapshotOfRead(outcome);
    if (seen === undefined) return ended() ? ENDED : outcome;
    // A read of the followed round once a next bet made another round current:
    // only that round's own checks see it (session-follow.ts). It is not shown
    // to the open-round guard, which would then let a second start through
    // while the current round is open, nor to the game.
    if (of !== undefined && current() !== of && isOfRound(seen, of.roundId)) {
      if (!admit(seen)) return CHANGED;
      return ended() ? ENDED : outcome;
    }
    const given = await see(seen);
    if (ended()) return ENDED;
    if (given === undefined) return CHANGED;
    return given === seen
      ? outcome
      : Object.freeze({ kind: "snapshot", snapshot: given });
  };

  const read = (): Promise<SessionRead> => readFor();

  // W-86's background read of a round whose result came from its start.
  const follower = createFollower({
    read: readFor,
    current,
    closed: () => ended() || changed(),
    clock: host.clock,
    answer: host.answer,
  });

  const settle = (flow: SessionRound, before: Before): SessionRead => {
    if (ended()) return ENDED;
    if (changed()) return CHANGED;
    follower.answered(flow);
    const error = flow.lastError();
    if (error !== undefined && error !== before.error) {
      return readOfError(error);
    }
    // An answer that was a stale read of the round (W-29) is what the action
    // got: the UI drops it for its lower `version` and reads again (W-35), and
    // the game's bridge ignores it; the round did not read it in.
    // Only this action's own stale answer: one left from before it is not.
    const stale = flow.staleRead();
    const answer =
      stale !== undefined && stale !== before.stale ? stale : flow.latest();
    return Object.freeze({ kind: "snapshot", snapshot: show(answer) });
  };

  // Open while it is not over (`ended` is) and the latest Snapshot the guard
  // saw is of that round (a read that shows `idle` or another round lets a new
  // round start).
  const holdsOpenRound = (): boolean => {
    const flow = current();
    return (
      flow !== undefined && !flow.over() && shown?.roundId === flow.roundId
    );
  };

  const atMount = (): ValidSnapshotV2 | undefined => {
    const flow = current();
    const latest = flow?.latest() ?? reader.latest();
    return latest !== undefined && givenToGame(latest, flow)
      ? latest
      : undefined;
  };

  return Object.freeze({
    see,
    settle,
    read,
    holdsOpenRound,
    admit,
    changed,
    round: (): RoundState | undefined => {
      const flow = current();
      if (flow === undefined) return undefined;
      return host.stateOf === undefined
        ? roundStateOf(flow)
        : host.stateOf(flow);
    },
    atMount,
    change: guard.change,
    roundEarly: (roundId: string | undefined) => {
      const flow = current();
      return flow?.roundId === roundId ? flow?.result()?.payout : undefined;
    },
    follow: follower.follow,
  });
};
