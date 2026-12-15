// The wait before a run's next start (W-61): the interval on the session's
// clock, and then, for a game that declared `reveal`, the end of its reveal of
// the result of the run's round (W-38, reveal-hold.ts). One wait at a time; a
// cancelled wait starts nothing.

export type AutoplayWaitPorts = {
  readonly setTimeout: (callback: () => void, delayMs: number) => unknown;
  readonly clearTimeout: (handle: unknown) => void;
  /**
   * Runs `go` once the game's reveal of `roundId`'s result ended (at once for a
   * game that declared no `reveal`), and returns the cancel.
   */
  readonly afterReveal?: (go: () => void, roundId: string) => () => void;
};

export type AutoplayWait = {
  /** Waits `delayMs`, then the reveal of `roundId`, then calls `go`. */
  readonly arm: (go: () => void, delayMs: number, roundId?: string) => void;
  /** Whether a wait is armed. */
  readonly armed: () => boolean;
  readonly cancel: () => void;
};

export const createAutoplayWait = (ports: AutoplayWaitPorts): AutoplayWait => {
  let timer: unknown;
  let cancelReveal: (() => void) | undefined;
  const cancel = (): void => {
    if (timer !== undefined) ports.clearTimeout(timer);
    timer = undefined;
    cancelReveal?.();
    cancelReveal = undefined;
  };
  return Object.freeze({
    arm: (go: () => void, delayMs: number, roundId?: string): void => {
      cancel();
      timer = ports.setTimeout(() => {
        timer = undefined;
        const { afterReveal } = ports;
        if (afterReveal === undefined || roundId === undefined) {
          go();
          return;
        }
        let waiting = true;
        const stop = afterReveal(() => {
          waiting = false;
          cancelReveal = undefined;
          go();
        }, roundId);
        if (waiting) cancelReveal = stop;
      }, delayMs);
    },
    armed: (): boolean => timer !== undefined || cancelReveal !== undefined,
    cancel,
  });
};
