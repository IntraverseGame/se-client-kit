// The open session's use cases (W-22 to W-24, W-37, W-42, W-83, W-103): read,
// start, cash out, pick, mount, seed, round state, close. One start or cash-out
// at a time (`busy`; a start while the held round is open `round-exists`;
// nothing sent), or, with overlap (W-100, session-overlap.ts), bets in parallel
// up to the depth; each runs W-82 to W-88. A Snapshot that changes the session
// (W-53) is not read in: every use case answers `session-changed`. No secret.

import { createAutoplayRun } from "./autoplay-run.ts";
import { redacting } from "./redaction.ts";
import { createSessionActions } from "./session-actions.ts";
import { createSessionDelegation } from "./session-delegation.ts";
import { createGameMounting } from "./session-mount.ts";
import { createOverlap } from "./session-overlap.ts";
import type { PlaySessionHandle, PlaySessionParts } from "./session-parts.ts";
import {
  CHANGED,
  createSessionReads,
  createSnapshotReader,
  ENDED,
  FRESH,
  readOfError,
  refused,
} from "./session-reads.ts";
import { createSeededUse } from "./session-seeded.ts";
import type {
  ChangeSource,
  PlaySession,
  SessionRead,
} from "./session-types.ts";

export const createPlaySession = (
  parts: PlaySessionParts,
): PlaySessionHandle => {
  const { flow: flowOptions, ended } = parts;
  const endListeners = new Set<() => void>();
  const changeListeners = new Set<
    (read: SessionRead, source: ChangeSource) => void
  >();
  // The held rounds, by id and in bet order (RFC-011); the last is the session's.
  const overlap = createOverlap({
    bridge: () => mounting.bridge(),
    closed: () => closed() !== undefined,
    playback: () => reads.presentation() === "playback",
    keepsMany: () => seededUse.evidence.setOpenRounds !== undefined,
  });
  const current = overlap.last;
  // A start or a cash-out in flight: a second one is refused, never sent.
  let acting: "start" | "other" | false = false;
  const seededUse = createSeededUse({ ...parts.seeded, overlap });

  const reader = createSnapshotReader({
    transport: flowOptions.transport,
    authorization: flowOptions.authorization,
    stop: () => closed() !== undefined,
  });
  const reads = createSessionReads({
    reader,
    current,
    overlap,
    bridge: () => mounting.bridge(),
    reveals: () => mounting.reveals(),
    ended,
    // The Snapshot that changes the session closes the game's bridge: nothing
    // more is forwarded to the game (W-53).
    onChange: () => {
      mounting.close();
    },
    // W-86's background read: the run sees it; as a read, it moves no focus.
    clock: parts.clock,
    answer: answer => {
      autoplay.see(answer);
      for (const listener of changeListeners) listener(answer, "read");
    },
  });
  const { see, settle, read, holdsOpenRound, admit, changed } = reads;
  // The newest of the round's own latest and the last read (W-29).
  const latest = (): ReturnType<typeof reader.latest> => {
    const last = reader.latest();
    const own = current()?.latest();
    return own === undefined ||
      (last !== undefined && last.version > own.version)
      ? last
      : own;
  };
  // A start's answer's result: followed (W-86), released in bet order (W-100).
  const resulted = (flow: Parameters<typeof reads.follow>[0]): void => {
    reads.follow(flow);
    overlap.pump();
  };
  const delegation = createSessionDelegation(parts.delegation, {
    ended,
    playback: () => latest()?.presentation === "playback",
    roundOpen: holdsOpenRound,
  });

  /** One start or cash-out at a time: another is refused `busy`, unsent. */
  const oneAtATime = async (
    action: () => Promise<SessionRead>,
    kind: "start" | "other" = "other",
  ): Promise<SessionRead> => {
    if (acting !== false) return refused("busy");
    acting = kind;
    try {
      return await action();
    } finally {
      acting = false;
    }
  };

  const startOnce: PlaySession["start"] = async (bet, grantId, batch) => {
    // With overlap the depth is the rule (`startNow`), not the open round.
    if (!overlap.on() && holdsOpenRound()) return refused("round-exists");
    const carried = delegation.carried();
    const ticket = overlap.bet(batch);
    try {
      const flow = await seededUse.start({
        randomUuid: parts.randomUuid,
        bet,
        ...(grantId === undefined ? {} : { grantId }),
        ...(carried === undefined ? {} : { delegation: carried }),
        admit,
        ended,
        wire: flowOptions,
        // The round is the session's before its first Snapshot is read.
        onFlow: ticket.hold,
        newest: ticket.newest,
        // A book result from the start's answer: read in the background (W-86).
        onResult: resulted,
      });
      ticket.done();
      // The start's answer changed the session (W-53): it is not read in.
      if (flow === undefined) return ended() ? ENDED : CHANGED;
      return settle(flow, FRESH);
    } catch (error) {
      ticket.done();
      if (ended()) return ENDED;
      if (!(error instanceof Error)) throw error;
      const outcome = readOfError(error);
      if (outcome.kind === "problem" && carried !== undefined) {
        const { status, code } = outcome.problem;
        delegation.startRefused(carried, status, code);
      }
      if (
        outcome.kind === "problem" &&
        outcome.problem.snapshot !== undefined
      ) {
        // `ROUND_ACTIVE`: the open round is shown; the shell holds no state
        // for it, so it signs nothing in it (W-42).
        const seen = await see(outcome.problem.snapshot);
        if (seen === undefined) return CHANGED;
      }
      return outcome;
    }
  };

  /** The answer of a use case that may not run (ended or changed). */
  const closed = (): SessionRead | undefined => {
    if (ended()) return ENDED;
    return changed() ? CHANGED : undefined;
  };

  const startNow: PlaySession["start"] = (bet, grantId, batch) => {
    // No start after a delegated refusal (W-71) or a failed round (W-88).
    const answer =
      closed() ??
      (seededUse.failed() ? refused("round-failed") : undefined) ??
      (delegation.refusesStart() ? refused("delegation-refused") : undefined);
    if (answer !== undefined) return Promise.resolve(answer);
    if (!overlap.on())
      return oneAtATime(() => startOnce(bet, grantId, batch), "start");
    // Overlap (W-100): bets go in parallel up to the depth (a result not yet
    // shown holds its place); a free bet only with no round in flight.
    if (overlap.full(grantId !== undefined)) {
      return Promise.resolve(refused("round-exists"));
    }
    // A cash-out is `busy`; a start sent before the depth was fixed is not.
    if (acting === "other") return Promise.resolve(refused("busy"));
    return startOnce(bet, grantId, batch);
  };

  // Autoplay (RFC-005, W-61): the run starts through `startNow` and sees every
  // answer; its starts' answers reach the UI through `onChange`.
  const autoplay = createAutoplayRun({
    latest,
    early: reads.roundEarly,
    start: startNow,
    closed: () => closed() !== undefined,
    // A run begins only with no round in flight (RFC-011 section I).
    inFlight: () => overlap.inFlight(),
    // Marked as the run's, so the UI moves no focus for it (W-61).
    answer: answer => {
      for (const listener of changeListeners) listener(answer, "autoplay");
    },
    setTimeout: (callback, delayMs) =>
      parts.clock.setTimeout(callback, delayMs),
    clearTimeout: handle => parts.clock.clearTimeout(handle),
    // A `reveal` game's reveal of the result (W-38), held by the mounting.
    afterReveal: (go, roundId) => mounting.afterReveal(go, roundId),
  });

  /** Lets the run see an answer before the UI gets it. */
  const seen = async (answer: Promise<SessionRead>): Promise<SessionRead> => {
    const outcome = await answer;
    autoplay.see(outcome);
    return outcome;
  };

  // The player's own start is refused while a run goes.
  const start: PlaySession["start"] = (bet, grantId, batch) =>
    autoplay.running()
      ? Promise.resolve(refused("busy"))
      : seen(startNow(bet, grantId, batch));

  const actions = createSessionActions({
    reader,
    current,
    closed,
    changed,
    settle,
    oneAtATime,
    answer: (answer, source) => {
      autoplay.see(answer);
      for (const listener of changeListeners) listener(answer, source);
    },
  });

  const mounting = createGameMounting({
    ...parts,
    pick: actions.pick,
    changed,
    atMount: reads.atMount,
    stopAutoplay: autoplay.stop,
    capable: overlap.capable,
    depth: overlap.fix,
    roundsSent: overlap.pump,
    presented: () => reads.presentation() !== undefined,
  });

  const notifyEnd = (): void => {
    autoplay.stop("session-ended");
    delegation.end();
    mounting.close();
    seededUse.end();
    for (const listener of endListeners) listener();
    endListeners.clear();
  };

  const session: PlaySession = redacting({
    read: () => seen(read()),
    setPlayerSeed: seededUse.setPlayerSeed,
    onRoundFailed: seededUse.onRoundFailed,
    // "Check again" only reads, as for a move or cash-out not confirmed.
    checkAgain: () => seen(read()),
    start,
    grants: actions.grants,
    cashOut: () => seen(actions.cashOut()),
    ...delegation.useCase,
    autoplay: autoplay.begin,
    stopAutoplay: autoplay.stop,
    autoplayState: autoplay.state,
    onAutoplay: autoplay.onState,
    round: reads.round,
    depth: overlap.depth,
    inFlight: overlap.flight,
    places: overlap.places,
    onRoundResult: overlap.onResult,
    onDepth: overlap.onDepth,
    resultShown: overlap.shown,
    full: (free = false) => overlap.on() && overlap.full(free),
    gameOrigin: (): string => parts.gameOrigin,
    previousRound: () => parts.previousRound,
    mountGame: mounting.mountGame,
    onChange: (
      listener: (outcome: SessionRead, source: ChangeSource) => void,
    ): (() => void) => {
      changeListeners.add(listener);
      return (): void => {
        changeListeners.delete(listener);
      };
    },
    onEnd: (listener: () => void): (() => void) => {
      if (ended()) {
        listener();
        return (): void => {};
      }
      endListeners.add(listener);
      return (): void => {
        endListeners.delete(listener);
      };
    },
    ended,
    end: parts.end,
    close: parts.close,
  });
  return Object.freeze({ session, notifyEnd, change: reads.change });
};
