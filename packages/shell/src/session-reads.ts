// The session's read side (W-28, W-35, W-42): what the UI and the game
// are shown of the Snapshots read and of the round flow's answers, and whether
// the held round is still open (`round-exists`). The game gets only what
// W-38's hold allows (game-hold.ts). A Snapshot that changes the
// session (W-53) is not read in; then every read answers `session-changed`.
// Answers are validated Snapshots, typed errors, or closed codes; no logs.

import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import { gameSnapshotOf, givenToGame } from "./game-hold.ts";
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
import { createPresentationGuard } from "./session-presentation.ts";
import type { SessionReads, SessionReadsHost } from "./session-reads-types.ts";
import {
  type RoundState,
  roundStateOf,
  type SessionRound,
} from "./session-round.ts";
import type { SessionRead } from "./session-types.ts";
import { createSnapshotReader, type SnapshotRead } from "./snapshot-read.ts";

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
export type { Before, SessionReads, SessionReadsHost };

/** The validated Snapshot a read carries: its own, or a problem's embedded one. */
const snapshotOfRead = (read: SnapshotRead): ValidSnapshotV2 | undefined => {
  if (read.kind === "snapshot") return read.snapshot;
  return read.kind === "problem" ? read.problem.snapshot : undefined;
};

export const createSessionReads = (host: SessionReadsHost): SessionReads => {
  const { reader, current, ended } = host;
  const guard = createPresentationGuard();
  const changed = (): boolean => guard.change() !== undefined;
  // The session's first validated Snapshot is told once (`rounds`, W-100):
  // after a read's own hand-off to the game, so a `snapshot` message given
  // for it goes first; at once when it came another way (a start's answer).
  let presented = false;
  let seeing = 0;
  const tellPresented = (): void => {
    if (presented || seeing > 0 || guard.first() === undefined) return;
    presented = true;
    // `rounds` may go now (W-100, ADR-018).
    host.bridge()?.presented();
  };
  const admit = (snapshot: ValidSnapshotV2): boolean => {
    const admitted = guard.admit(snapshot);
    if (!admitted && guard.change() !== undefined) host.onChange();
    tellPresented();
    return admitted;
  };
  // What the UI is shown of a read: with overlap, never a held round's ended
  // Snapshot before its result is released (RFC-011 section F), but its
  // latest copy that had not ended. The game's and the guard's are unchanged.
  const forUi = (outcome: SessionRead): SessionRead => {
    if (outcome.kind !== "snapshot") return outcome;
    const back = host.overlap?.heldBack(outcome.snapshot);
    return back === undefined
      ? outcome
      : Object.freeze({ kind: "snapshot", snapshot: back });
  };
  // The latest validated Snapshot the round guard saw, of any round.
  let shown: ValidSnapshotV2 | undefined;

  // A game that declared `reveal` is given a book round's result by the read,
  // never by the start's answer: its bar and next bet wait for that read.
  const waits = (flow: SessionRound | undefined): boolean =>
    host.reveals() && flow?.result() !== undefined;

  // Shows a Snapshot to the round guard, and to the game unless W-38's hold
  // keeps it (the hand-off that made the round `ready` is the release). With
  // overlap, a read of a held round releases what is due whether or not a
  // bridge is mounted (RFC-011 section F); only the game's copy needs one.
  const show = (snapshot: ValidSnapshotV2): ValidSnapshotV2 => {
    shown = snapshot;
    const routed = host.overlap?.routed(snapshot) === true;
    const bridge = host.bridge();
    if (bridge !== undefined && !routed && givenToGame(snapshot, current())) {
      const flow = current();
      // Before its `hello`, a game has not said whether it declared `reveal`.
      const asRead = waits(flow) || bridge.state() === "awaiting-hello";
      bridge.sendSnapshot(
        asRead ? snapshot : gameSnapshotOf(snapshot, flow, host.overlap),
        !asRead &&
          flow?.roundId === snapshot.roundId &&
          host.overlap?.on() !== true &&
          flow?.repeats(),
      );
    }
    return snapshot;
  };

  // When observing the read led to a newer Snapshot of the round (by
  // `version`: the answer to the W-16 resend the read caused), the UI and the
  // game are shown that one, never the read's older one.
  const seeOnce = async (
    snapshot: ValidSnapshotV2,
  ): Promise<ValidSnapshotV2 | undefined> => {
    // W-53 before the round's own rules (W-52, W-84).
    if (!admit(snapshot)) return undefined;
    // Observed only by the held round it names (RFC-011 section D).
    const roundId = snapshot.status === "idle" ? undefined : snapshot.roundId;
    const flow =
      host.overlap?.of(roundId) ??
      (roundId !== undefined && current()?.roundId === roundId
        ? current()
        : undefined);
    if (flow !== undefined) await flow.observe(snapshot);
    // The session's round now: a start may have made another one current while
    // this read was observed, and its hold decides.
    const now = current();
    if (now === undefined) return show(snapshot);
    // A read the round did not take, or has moved past: its latest is shown.
    return show(
      now === flow && isOfRound(snapshot, now.roundId)
        ? now.latest()
        : snapshot,
    );
  };

  const see = async (
    snapshot: ValidSnapshotV2,
  ): Promise<ValidSnapshotV2 | undefined> => {
    seeing += 1;
    try {
      return await seeOnce(snapshot);
    } finally {
      seeing -= 1;
      tellPresented();
    }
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

  const read = async (): Promise<SessionRead> => forUi(await readFor());

  // W-86's background read of a round whose result came from its start. A
  // read that shows a held round over before its release is not handed on:
  // its result reaches the UI when it is released (RFC-011 section F).
  const follower = createFollower({
    read: readFor,
    current,
    closed: () => ended() || changed(),
    clock: host.clock,
    answer: outcome => {
      if (forUi(outcome) === outcome) host.answer(outcome);
    },
    tell: flow => {
      const snapshot = waits(flow) ? flow.latest() : show(flow.latest());
      host.answer(forUi(Object.freeze({ kind: "snapshot", snapshot })));
    },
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
    // One behind by the round, not by `version`, is not given: the UI would
    // take it.
    const stale = flow.staleRead();
    const answer =
      stale !== undefined &&
      stale !== before.stale &&
      stale.version < flow.latest().version
        ? stale
        : flow.latest();
    return forUi(Object.freeze({ kind: "snapshot", snapshot: show(answer) }));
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
      ? waits(flow)
        ? latest
        : gameSnapshotOf(latest, flow, host.overlap)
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
      return host.overlap === undefined
        ? roundStateOf(flow)
        : host.overlap.round(flow);
    },
    atMount,
    change: guard.change,
    presentation: () => guard.first()?.presentation,
    roundEarly: (roundId: string | undefined) => {
      const flow = current();
      return flow?.roundId === roundId ? flow?.result()?.payout : undefined;
    },
    follow: follower.follow,
  });
};
