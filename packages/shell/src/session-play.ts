// The open session's use cases (W-22 to W-26, W-37, W-42): read the Snapshot
// (validated, seen by the current round's checks), start a round, cash out,
// the game's pick and mount, the player's next client seed (W-77), with the
// current round's read-only state. One start or cash-out at a time: a second
// in flight is refused `busy`, and a start while the held round is not over
// `round-exists`; neither sends anything. While the round's required cancel
// holds the round (W-25) the session's reads are the cancel's own (W-35;
// session-reads.ts). A start runs the player-seed flow (W-82 to W-88,
// session-seeded.ts). Every Snapshot passes the session's one-presentation
// guard first (W-53): one that changes the session is not read in, the game's
// bridge is closed, and until the page is reloaded every use case answers
// `session-changed`. The wallet delegation (W-62 to W-71) adds its use case and
// the delegation every start carries. Every answer is a validated Snapshot, a
// typed error, or a closed code; nothing returns a key, token, or signature.

import { createAutoplayRun } from "./autoplay-run.ts";
import { createPickUseCase } from "./pick-use-case.ts";
import { redacting } from "./redaction.ts";
import { createSessionDelegation } from "./session-delegation.ts";
import { createGameMounting, type GameMountingHost } from "./session-mount.ts";
import type { PlaySessionHandle, PlaySessionParts } from "./session-parts.ts";
import {
  beforeOf,
  CHANGED,
  createSessionReads,
  ENDED,
  FRESH,
  readOfError,
  refused,
  type SessionReadsHost,
} from "./session-reads.ts";
import { type Bet, createSeededUse } from "./session-seeded.ts";
import type {
  ChangeSource,
  PlaySession,
  SessionRead,
} from "./session-types.ts";
import { createSnapshotReader, type FreeBetGrant } from "./snapshot-read.ts";

export const createPlaySession = (
  parts: PlaySessionParts,
): PlaySessionHandle => {
  const { flow: flowOptions, ended, signedStart } = parts;
  const endListeners = new Set<() => void>();
  const changeListeners = new Set<
    (read: SessionRead, source: ChangeSource) => void
  >();
  // The round the session holds: a config round's flow or a book round.
  let current: ReturnType<SessionReadsHost["current"]>;
  // A start or a cash-out in flight: a second one is refused, never sent.
  let acting = false;
  const seededUse = createSeededUse(parts.seeded);

  const reader = createSnapshotReader({
    transport: flowOptions.transport,
    authorization: flowOptions.authorization,
    stop: () => closed() !== undefined,
  });
  const reads = createSessionReads({
    reader,
    current: () => current,
    bridge: () => mounting.bridge(),
    ended,
    // The Snapshot that changes the session closes the game's bridge: nothing
    // more is forwarded to the game (W-53).
    onChange: () => {
      mounting.close();
    },
  });
  const { see, settle, read, holdsOpenRound, admit, changed } = reads;
  // The newest of the round's own latest and the last read (W-29).
  const latest = (): ReturnType<typeof reader.latest> => {
    const last = reader.latest();
    const own = current?.latest();
    return own === undefined ||
      (last !== undefined && last.version > own.version)
      ? last
      : own;
  };
  const delegation = createSessionDelegation(parts.delegation, {
    ended,
    playback: () => latest()?.presentation === "playback",
    roundOpen: holdsOpenRound,
  });

  /** One start or cash-out at a time: another is refused `busy`, unsent. */
  const oneAtATime = async (
    action: () => Promise<SessionRead>,
  ): Promise<SessionRead> => {
    if (acting) return refused("busy");
    acting = true;
    try {
      return await action();
    } finally {
      acting = false;
    }
  };

  const startOnce = async (
    bet: Bet,
    grantId?: string,
  ): Promise<SessionRead> => {
    if (holdsOpenRound()) return refused("round-exists");
    const carried = delegation.carried();
    // A book game's slot is read beside its start (W-78).
    if (latest()?.presentation === "playback") signedStart.slots?.prefetch();
    try {
      const flow = await seededUse.start({
        randomUuid: parts.randomUuid,
        bet,
        ...(grantId === undefined ? {} : { grantId }),
        ...(carried === undefined ? {} : { delegation: carried }),
        admit,
        ended,
        block: { ...flowOptions, admit, signedStart },
        // The round is the session's before its first Snapshot is read, so a
        // read during the cancel that Snapshot requires is held (W-25).
        onFlow: started => {
          current = started;
        },
      });
      // The start's answer changed the session (W-53): it is not read in.
      if (flow === undefined) return ended() ? ENDED : CHANGED;
      // A cancel the round's first Snapshot required is part of the start: once
      // its reads decide it, the start answers with the round (W-25).
      return settle(flow, FRESH);
    } catch (error) {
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

  /** The answer of a use case that may not run: the session ended or changed. */
  const closed = (): SessionRead | undefined => {
    if (ended()) return ENDED;
    return changed() ? CHANGED : undefined;
  };

  const startNow = (bet: Bet, grantId?: string): Promise<SessionRead> => {
    // No start after a delegated refusal (W-71) or a failed round (W-88).
    const answer =
      closed() ??
      (seededUse.failed() ? refused("round-failed") : undefined) ??
      (delegation.refusesStart() ? refused("delegation-refused") : undefined);
    return answer === undefined
      ? oneAtATime(() => startOnce(bet, grantId))
      : Promise.resolve(answer);
  };

  // Autoplay (RFC-005, W-61): the run sends W-22's starts through `startNow`
  // and sees every answer the session gives; its starts' answers reach the UI
  // through `onChange`.
  const autoplay = createAutoplayRun({
    latest,
    start: startNow,
    failure: () => reads.round()?.failure,
    closed: () => closed() !== undefined,
    // Marked as the run's, so the UI moves no focus for it (W-61).
    answer: answer => {
      for (const listener of changeListeners) listener(answer, "autoplay");
    },
    setTimeout: (callback, delayMs) =>
      parts.clock.setTimeout(callback, delayMs),
    clearTimeout: handle => {
      parts.clock.clearTimeout(handle);
    },
  });

  /** Lets the run see an answer before the UI gets it. */
  const seen = async (answer: Promise<SessionRead>): Promise<SessionRead> => {
    const outcome = await answer;
    autoplay.see(outcome);
    return outcome;
  };

  // The player's own start is refused while a run goes: the run sends them.
  const start = (bet: Bet, grantId?: string): Promise<SessionRead> =>
    autoplay.running()
      ? Promise.resolve(refused("busy"))
      : seen(startNow(bet, grantId));

  // The usable free-bet grants (W-74): none once closed; no page is asked then.
  const grants = async (): Promise<readonly FreeBetGrant[]> => {
    if (closed() !== undefined) return [];
    let found: readonly FreeBetGrant[];
    try {
      found = await reader.grants();
    } catch (error) {
      // A session that ended while a read was in flight is none, not a throw.
      if (closed() !== undefined) return [];
      throw error;
    }
    return closed() === undefined ? found : [];
  };

  const cashOutOnce = async (): Promise<SessionRead> => {
    const flow = current;
    if (flow === undefined) return refused("not_active");
    const before = beforeOf(flow);
    const outcome = await flow.cashOut();
    return outcome.accepted ? settle(flow, before) : refused(outcome.reason);
  };

  const cashOut = (): Promise<SessionRead> => {
    const answer = closed();
    return answer === undefined
      ? oneAtATime(cashOutOnce)
      : Promise.resolve(answer);
  };

  // A changed session takes no pick (W-53): its bridge is closed anyway.
  const flowPick = createPickUseCase(() => (changed() ? undefined : current));
  // The game's pick, through the round flow (the gate, W-23); its answer
  // reaches the UI through `onChange`.
  const pick: GameMountingHost["pick"] = async value => {
    const flow = current;
    const before = beforeOf(flow);
    const outcome = await flowPick(value);
    if (outcome.accepted && flow !== undefined) {
      const answer = settle(flow, before);
      autoplay.see(answer);
      for (const listener of changeListeners) listener(answer, "pick");
    }
    return outcome;
  };

  const mounting = createGameMounting({
    ...parts,
    pick,
    changed,
    atMount: reads.atMount,
    stopAutoplay: autoplay.stop,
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
    setClientSeed: signedStart.seeds.set,
    setPlayerSeed: seededUse.setPlayerSeed,
    onRoundFailed: seededUse.onRoundFailed,
    // From `check-later`, `read` is the cancel's "check again" read (W-35).
    checkAgain: () => seen(read()),
    start,
    grants,
    cashOut: () => seen(cashOut()),
    ...delegation.useCase,
    autoplay: autoplay.begin,
    stopAutoplay: autoplay.stop,
    autoplayState: autoplay.state,
    onAutoplay: autoplay.onState,
    round: reads.round,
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
  });
  return Object.freeze({ session, notifyEnd, change: reads.change });
};
