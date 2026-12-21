// Test-only: a scripted stand-in for the shell's overlapping book rounds
// (W-100): the session's depth, the rounds in flight, and the results the
// shell releases in bet order, all set or fired by the test.

import type { PlaySession, RoundResult } from "@intraverse/se-client-shell";

export type OverlapMembers = Pick<
  PlaySession,
  | "depth"
  | "inFlight"
  | "places"
  | "onRoundResult"
  | "resultShown"
  | "full"
  | "onDepth"
>;

export type FakeOverlap = {
  readonly members: OverlapMembers;
  /** The depth the rounds message acknowledged (1: no overlap). */
  readonly setDepth: (depth: number) => void;
  /** The game's `hello` fixed the depth `depth`, as the shell tells it. */
  readonly fixDepth: (depth: number) => void;
  /** The ids of the rounds in flight, oldest first. */
  readonly setInFlight: (roundIds: readonly string[]) => void;
  /** Releases a round's result, as the shell does in bet order. */
  readonly release: (result: RoundResult) => void;
  /** The ended rounds queued behind an earlier one, as the shell counts them. */
  readonly setQueued: (count: number) => void;
  /** The round ids the UI said it showed, in order. */
  readonly shown: readonly string[];
};

export const createFakeOverlap = (): FakeOverlap => {
  let depth = 1;
  let roundIds: readonly string[] = [];
  const listeners = new Set<(result: RoundResult) => void>();
  const shown: string[] = [];
  const depthListeners = new Set<(depth: number) => void>();
  const released: string[] = [];
  let queued = 0;
  const taken = (): number =>
    roundIds.length +
    queued +
    released.filter(id => !shown.includes(id)).length;
  return {
    members: {
      depth: () => depth,
      inFlight: () => ({ count: roundIds.length, roundIds }),
      onRoundResult: listener => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      onDepth: listener => {
        depthListeners.add(listener);
        return () => depthListeners.delete(listener);
      },
      resultShown: roundId => {
        shown.push(roundId);
      },
      // As the shell counts: in flight, queued, and released not yet shown.
      places: () => Math.max(0, depth - taken()),
      full: (free = false) => (free && roundIds.length > 0) || taken() >= depth,
    },
    shown,
    setDepth: value => {
      depth = value;
    },
    fixDepth: value => {
      depth = value;
      for (const listener of depthListeners) listener(value);
    },
    setInFlight: ids => {
      roundIds = ids;
    },
    setQueued: count => {
      queued = count;
    },
    release: result => {
      released.push(result.round.roundId);
      for (const listener of listeners) listener(result);
    },
  };
};
