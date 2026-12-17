// Test-only: a scripted stand-in for the shell's `PlaySession`, so the
// Wrapper's wiring is tested without a key, a token, or a network. Reads,
// starts, and cash-outs answer from queues; the round's checks, the game
// origin, the HUD grant, and the mount's answer are set by the test; changes
// and the end are fired by it. Snapshots are the golden `valid/` vectors (T-5).

import { snapshotValidVectors } from "@intraverse/se-client-contracts/testing";
import type {
  AutoplayBegin,
  AutoplayRequest,
  AutoplayState,
  Bet,
  ChangeSource,
  FreeBetGrant,
  GameMount,
  GameMountOptions,
  PlaySession,
  RoundFailedEvent,
  RoundState,
  SessionRead,
  ValidPlayProblemV2,
  ValidSnapshotV2,
} from "@intraverse/se-client-shell";

import {
  createFakeDelegation,
  type FakeDelegation,
} from "./fake-delegation.ts";
import { createFakeOverlap, type FakeOverlap } from "./fake-overlap.ts";

/** A valid Snapshot vector as the shell hands it over, validated by T-5. */
export const validSnapshot = (name: string): ValidSnapshotV2 => {
  const file = snapshotValidVectors[name] as { readonly input: unknown };
  return structuredClone(file.input) as ValidSnapshotV2;
};

/** A valid typed-error vector as the shell hands it over (T-5 validates it). */
export const problemRead = (name: string): SessionRead => {
  const file = snapshotValidVectors[name] as { readonly input: unknown };
  return {
    kind: "problem",
    problem: structuredClone(file.input) as ValidPlayProblemV2,
  };
};

export const snapshotRead = (name: string): SessionRead => ({
  kind: "snapshot",
  snapshot: validSnapshot(name),
});

/** The earlier round a session names (`PlaySession.previousRound`, W-40a). */
export type PreviousRound = NonNullable<
  ReturnType<PlaySession["previousRound"]>
>;

export type FakeSession = {
  readonly session: PlaySession;
  /** What the next reads answer, in order (the last one repeats). */
  readonly reads: SessionRead[];
  readonly starts: Bet[];
  /** The `grantId` of each start, `undefined` for one paid from the balance. */
  readonly startGrants: (string | undefined)[];
  /** What the next grants reads answer, in order (the last one repeats). */
  readonly grantAnswers: (readonly FreeBetGrant[])[];
  /** How many times the grants were read (W-74). */
  readonly grantReads: () => number;
  readonly cashOuts: () => number;
  /** How many reads the session served (`read`, not "check again"). */
  readonly served: () => number;
  readonly checks: () => number;
  readonly answerStart: (read: SessionRead) => void;
  readonly answerCashOut: (read: SessionRead) => void;
  readonly setRound: (round: RoundState | undefined) => void;
  /** The earlier round the stand-in's redeem named (W-40a), none by default. */
  readonly setPreviousRound: (round: PreviousRound | undefined) => void;
  readonly setMount: (answer: (options: GameMountOptions) => GameMount) => void;
  readonly mounts: GameMountOptions[];
  /** Fires an answer that arrives outside a call (a game's pick, by default). */
  readonly change: (read: SessionRead, source?: ChangeSource) => void;
  /** Ends the session, as a refresh failure would (W-7). */
  readonly endNow: () => void;
  /** Each `close` call's `leaving` flag, and what it answers (W-103). */
  readonly closes: boolean[];
  readonly answerClose: (answer: ReturnType<PlaySession["close"]>) => void;
  /** The runs of autoplay asked for, and the stops (W-61). */
  readonly autoplays: AutoplayRequest[];
  readonly stops: string[];
  readonly runState: (state: AutoplayState) => void;
  /** What the next `autoplay` answers (`{ ok: true }` by default). */
  readonly answerAutoplay: (begin: AutoplayBegin) => void;
  /** The scripted delegation use case (W-62 to W-71). */
  readonly delegation: FakeDelegation;
  /** Runs with each start's answer, before the start resolves. */
  readonly onStart: (hook: (answer: SessionRead) => void) => void;
  /** The typed seed the shell holds for the next bet (W-83). */
  readonly playerSeed: () => string | undefined;
  /** Every text `setPlayerSeed` was called with, valid or not. */
  readonly playerSeedCalls: (string | undefined)[];
  /** The shell reports a round in the failed-round state (W-88). */
  readonly roundFailed: (event: RoundFailedEvent) => void;
  /** Overlapping book rounds (W-100): depth 1 unless a test sets it. */
  readonly overlap: FakeOverlap;
  readonly setControls: (granted: boolean) => void;
};

/** The next answer of a queue (the last one repeats). */
const next = (queue: SessionRead[]): SessionRead =>
  (queue.length > 1 ? queue.shift() : queue[0]) ?? { kind: "network" };

/** Reads past this many never answer (far more than any test makes). */
const READ_LIMIT = 1_000;

/** The D the stand-in's redeem gave it; `setMount` decides the bridge's verdict. */
export const FAKE_GAME_ORIGIN = "https://game.example.net";

const ENDED_MOUNT = { ok: false, refusal: "session-ended" } as const;
/** By default the session refuses the mount, as an ended one does. */
const refuseMount = (_: GameMountOptions): GameMount => ENDED_MOUNT;

export const createFakeSession = (): FakeSession => {
  const delegation = createFakeDelegation();
  const overlap = createFakeOverlap();
  let startHook: ((answer: SessionRead) => void) | undefined;
  const reads: SessionRead[] = [];
  const starts: Bet[] = [];
  const startGrants: (string | undefined)[] = [];
  const grantAnswers: (readonly FreeBetGrant[])[] = [];
  let grantReads = 0;
  const mounts: GameMountOptions[] = [];
  const startAnswers: SessionRead[] = [];
  const cashOutAnswers: SessionRead[] = [];
  const changeListeners = new Set<
    (read: SessionRead, source: ChangeSource) => void
  >();
  const endListeners = new Set<() => void>();
  let cashOuts = 0;
  let checks = 0;
  let served = 0;
  let round: RoundState | undefined;
  let previous: PreviousRound | undefined;
  let ended = false;
  const closes: boolean[] = [];
  let closeAnswer: ReturnType<PlaySession["close"]> | undefined;
  const endNow = (): void => {
    ended = true;
    for (const listener of endListeners) listener();
  };
  let mount = refuseMount;
  const autoplays: AutoplayRequest[] = [];
  const stops: string[] = [];
  const runListeners = new Set<(state: AutoplayState) => void>();
  let run: AutoplayState = { kind: "idle" };
  let autoplayBegin: AutoplayBegin = { ok: true };
  let playerSeed: string | undefined;
  const playerSeedCalls: (string | undefined)[] = [];
  const failedListeners = new Set<(event: RoundFailedEvent) => void>();
  const nextRead = (): Promise<SessionRead> =>
    Promise.resolve(ended ? { kind: "session-ended" } : next(reads));
  const session: PlaySession & { controls: boolean } = {
    read: () => {
      served += 1;
      // A runaway read loop (a bug) is stopped here: the reads answer at once,
      // so it would never yield to a timer, and the test would hang instead of
      // failing on its count.
      if (served > READ_LIMIT) return new Promise<SessionRead>(() => {});
      return nextRead();
    },
    // The shell's rule (W-83): 1 to 64 UTF-8 bytes.
    setPlayerSeed: text => {
      playerSeedCalls.push(text);
      if (text !== undefined) {
        const { length } = new TextEncoder().encode(text);
        if (length < 1 || length > 64) return false;
      }
      playerSeed = text;
      return true;
    },
    onRoundFailed: listener => {
      failedListeners.add(listener);
      return () => failedListeners.delete(listener);
    },
    checkAgain: () => {
      checks += 1;
      return nextRead();
    },
    start: (bet, grantId) => {
      starts.push(bet);
      startGrants.push(grantId);
      const answer = next(startAnswers);
      // What the shell decides with the answer, before it returns (W-71).
      startHook?.(answer);
      return Promise.resolve(answer);
    },
    grants: () => {
      grantReads += 1;
      return Promise.resolve(
        (grantAnswers.length > 1 ? grantAnswers.shift() : grantAnswers[0]) ??
          [],
      );
    },
    cashOut: () => {
      cashOuts += 1;
      return Promise.resolve(next(cashOutAnswers));
    },
    round: () => round,
    // Nothing offered unless a test offers it (W-62 to W-71).
    ...delegation.members,
    ...overlap.members,
    gameOrigin: () => FAKE_GAME_ORIGIN,
    previousRound: () => previous,
    controls: false,
    mountGame: options => {
      mounts.push(options);
      return mount(options);
    },
    onChange: listener => {
      changeListeners.add(listener);
      return () => changeListeners.delete(listener);
    },
    onEnd: listener => {
      endListeners.add(listener);
      return () => endListeners.delete(listener);
    },
    ended: () => ended,
    end: () => {
      ended = true;
    },
    close: (leaving = false) => {
      closes.push(leaving);
      // A scripted answer stands for a close held by a refresh: not ended yet.
      if (!ended && closeAnswer === undefined) endNow();
      return closeAnswer ?? Promise.resolve("ended");
    },
    autoplay: request => {
      autoplays.push(request);
      return autoplayBegin;
    },
    stopAutoplay: reason => {
      stops.push(reason);
    },
    autoplayState: () => run,
    onAutoplay: listener => {
      runListeners.add(listener);
      return () => runListeners.delete(listener);
    },
  };
  return {
    session,
    reads,
    starts,
    startGrants,
    grantAnswers,
    grantReads: () => grantReads,
    cashOuts: () => cashOuts,
    served: () => served,
    checks: () => checks,
    answerStart: read => startAnswers.push(read),
    answerCashOut: read => cashOutAnswers.push(read),
    setRound: value => {
      round = value;
    },
    setPreviousRound: value => {
      previous = value;
    },
    setControls: granted => {
      session.controls = granted;
    },
    setMount: answer => {
      mount = answer;
    },
    mounts,
    change: (read, source = "pick") => {
      for (const listener of changeListeners) listener(read, source);
    },
    endNow,
    closes,
    answerClose: answer => {
      closeAnswer = answer;
    },
    autoplays,
    stops,
    answerAutoplay: begin => {
      autoplayBegin = begin;
    },
    runState: state => {
      run = state;
      for (const listener of runListeners) listener(state);
    },
    delegation,
    overlap,
    playerSeed: () => playerSeed,
    playerSeedCalls,
    roundFailed: event => {
      for (const listener of failedListeners) listener(event);
    },
    onStart: hook => {
      startHook = hook;
    },
  };
};
