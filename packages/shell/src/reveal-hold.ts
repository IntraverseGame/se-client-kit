// The reveal hold (the `reveal` capability, W-38, ADR-019): while a game that
// declared `reveal` plays a result's reveal, the Wrapper holds that result in
// its bar, and a run of autoplay holds its next start. The bridge says when a
// round's hold begins (it sent the game that round's result) and when it ends
// (the game's `revealed`, for that round or for every round, another round for
// a game that plays one at a time, or the bridge's close). Each held round has
// its own deadline: its hold ends at the cap after it began, whatever the game
// does, so a game that never says `revealed` cannot stall the bar or a run.
// Several rounds may be held at once (a game that declared `overlap`, ADR-018).
// In memory only. It decides nothing of a round: the shell's checks, the
// round's money, and W-38's hold of an `active` Snapshot do not wait on it.

/** The longest a reveal holds a round's result, in milliseconds. */
export const REVEAL_HOLD_CAP_MS = 10_000;

// How many rounds whose hold ended are remembered, so a later wait on one goes
// at once: more than the most rounds a page keeps in flight (8).
const REMEMBERED = 32;

export type RevealHoldPorts = {
  readonly setTimeout: (callback: () => void, delayMs: number) => unknown;
  readonly clearTimeout: (handle: unknown) => void;
  /** The cap; `REVEAL_HOLD_CAP_MS` without it. */
  readonly capMs?: number;
};

export type RevealHold = {
  /**
   * Whether the mounted game declared `reveal`: false until its `hello` and
   * after the bridge's close. Turning it off ends every hold and every wait.
   */
  readonly expect: (reveals: boolean) => void;
  readonly expected: () => boolean;
  /** The game is revealing the result of `roundId`: its hold and cap begin. */
  readonly hold: (roundId: string) => void;
  /** Ends the hold of `roundId`, or, with none, every hold. */
  readonly release: (roundId?: string) => void;
  /** The rounds whose result is held, in the order their holds began. */
  readonly held: () => readonly string[];
  /**
   * Calls `go` once the game's reveal of `roundId` ended: at once when the game
   * declared no `reveal` or that reveal already ended; otherwise when it ends,
   * or, while the reveal has not begun (the game is not yet sent the result),
   * at the cap from this call. Returns the cancel.
   */
  readonly afterRelease: (go: () => void, roundId: string) => () => void;
  /** Called with the held rounds on every change; an empty list when none. */
  readonly onChange: (
    listener: (held: readonly string[]) => void,
  ) => () => void;
};

type Waiter = {
  readonly roundId: string;
  readonly go: () => void;
  timer: unknown;
};

export const createRevealHold = (ports: RevealHoldPorts): RevealHold => {
  const capMs = ports.capMs ?? REVEAL_HOLD_CAP_MS;
  const listeners = new Set<(held: readonly string[]) => void>();
  const waiters = new Set<Waiter>();
  // Each held round, with its cap's timer, in the order its hold began.
  const holds = new Map<string, unknown>();
  // The rounds whose hold ended, newest last.
  const ended = new Set<string>();
  let reveals = false;

  const heldNow = (): readonly string[] => Object.freeze([...holds.keys()]);

  const publish = (): void => {
    const held = heldNow();
    for (const listener of listeners) listener(held);
  };

  const stopTimer = (handle: unknown): void => {
    if (handle !== undefined) ports.clearTimeout(handle);
  };

  const fire = (ready: (waiter: Waiter) => boolean): void => {
    const due = [...waiters].filter(waiter => ready(waiter));
    for (const waiter of due) {
      waiters.delete(waiter);
      stopTimer(waiter.timer);
    }
    for (const waiter of due) waiter.go();
  };

  const remember = (roundId: string): void => {
    ended.delete(roundId);
    ended.add(roundId);
    if (ended.size <= REMEMBERED) return;
    const [oldest] = ended;
    if (oldest !== undefined) ended.delete(oldest);
  };

  // Ends the holds of `rounds`: their caps stop, the UI hears it once, and
  // their waiters go.
  const end = (rounds: readonly string[]): void => {
    const over = rounds.filter(roundId => holds.has(roundId));
    if (over.length === 0) return;
    for (const roundId of over) {
      stopTimer(holds.get(roundId));
      holds.delete(roundId);
      remember(roundId);
    }
    publish();
    fire(waiter => over.includes(waiter.roundId));
  };

  const hold = (roundId: string): void => {
    if (holds.has(roundId)) return;
    ended.delete(roundId);
    holds.set(
      roundId,
      ports.setTimeout(() => {
        holds.set(roundId, undefined);
        end([roundId]);
      }, capMs),
    );
    publish();
    // This round's waiters now wait on its hold's cap, not their own.
    for (const waiter of waiters) {
      if (waiter.roundId !== roundId) continue;
      stopTimer(waiter.timer);
      waiter.timer = undefined;
    }
  };

  const afterRelease = (go: () => void, roundId: string): (() => void) => {
    if (!reveals || ended.has(roundId)) {
      go();
      return (): void => {};
    }
    // A fresh waiter per call, so one `go` given twice waits twice.
    const waiter: Waiter = { roundId, go, timer: undefined };
    if (!holds.has(roundId)) {
      waiter.timer = ports.setTimeout(() => {
        waiter.timer = undefined;
        fire(each => each === waiter);
      }, capMs);
    }
    waiters.add(waiter);
    return (): void => {
      stopTimer(waiter.timer);
      waiters.delete(waiter);
    };
  };

  return Object.freeze({
    expect: (on: boolean): void => {
      reveals = on;
      if (on) return;
      end([...holds.keys()]);
      fire(() => true);
    },
    expected: (): boolean => reveals,
    hold,
    release: (roundId?: string): void => {
      end(roundId === undefined ? [...holds.keys()] : [roundId]);
    },
    held: heldNow,
    afterRelease,
    onChange: (listener: (held: readonly string[]) => void): (() => void) => {
      listeners.add(listener);
      return (): void => {
        listeners.delete(listener);
      };
    },
  });
};
