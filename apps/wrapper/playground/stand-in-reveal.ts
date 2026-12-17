// The stand-in session's reveal hold (W-38, W-101), simulated as the shell's
// session holds it: each round a `reveal` game is revealing holds its result in
// the bar, and a run's next start, until the game's `revealed` or
// `REVEAL_HOLD_CAP_MS` after the hold began. The Wrapper hears the held rounds
// on every change, as the session's `onReveal` tells it. Local only.

import {
  type ControllerBridgeOptions,
  type GameMountOptions,
  REVEAL_HOLD_CAP_MS,
} from "@intraverse/se-client-shell";

export type StandInReveal = {
  /** The Wrapper's listener of the mounted game (`GameMountOptions`). */
  readonly listen: (onReveal: GameMountOptions["onReveal"]) => void;
  readonly hold: (roundId: string) => void;
  readonly release: (roundId: string) => void;
  /** Ends every hold: a new mount, or a game not compatible. */
  readonly releaseAll: () => void;
  /** Runs `go` once `roundId`'s hold ended (at once with none); the cancel. */
  readonly afterReveal: (go: () => void, roundId: string) => () => void;
};

export const createStandInReveal = (
  clock: Pick<ControllerBridgeOptions["clock"], "setTimeout" | "clearTimeout">,
): StandInReveal => {
  const holds = new Map<string, unknown>();
  const waiters = new Set<{
    readonly roundId: string;
    readonly go: () => void;
  }>();
  let onReveal: GameMountOptions["onReveal"];
  const release = (roundId: string): void => {
    if (!holds.has(roundId)) return;
    clock.clearTimeout(holds.get(roundId));
    holds.delete(roundId);
    onReveal?.([...holds.keys()]);
    for (const waiter of waiters) {
      if (waiter.roundId !== roundId) continue;
      waiters.delete(waiter);
      waiter.go();
    }
  };
  return {
    listen: next => {
      onReveal = next;
    },
    hold: roundId => {
      if (holds.has(roundId)) return;
      holds.set(
        roundId,
        clock.setTimeout(() => {
          release(roundId);
        }, REVEAL_HOLD_CAP_MS),
      );
      onReveal?.([...holds.keys()]);
    },
    release,
    releaseAll: () => {
      for (const roundId of holds.keys()) release(roundId);
    },
    afterReveal: (go, roundId) => {
      if (!holds.has(roundId)) {
        go();
        return () => {};
      }
      const waiter = { roundId, go };
      waiters.add(waiter);
      return () => {
        waiters.delete(waiter);
      };
    },
  };
};
