// The reveal hold (W-38, the `reveal` capability, ADR-019): each round held to
// its own deadline, several at once, each ended by its release, a release that
// names no round, or its cap, whichever comes first; `afterRelease` runs its
// callback once the reveal of the round it names ended (at once for a game
// that reveals nothing), unless cancelled.

import { describe, expect, it } from "vitest";

import { createRevealHold, REVEAL_HOLD_CAP_MS } from "./reveal-hold.ts";

/** Hand-driven timers: `fire` runs the timer set last that is still armed. */
const manualTimers = () => {
  const armed = new Map<number, { callback: () => void; delayMs: number }>();
  let next = 0;
  return {
    setTimeout: (callback: () => void, delayMs: number): unknown => {
      next += 1;
      armed.set(next, { callback, delayMs });
      return next;
    },
    clearTimeout: (handle: unknown): void => {
      armed.delete(handle as number);
    },
    armed: () => [...armed.values()].map(({ delayMs }) => delayMs),
    fire: (): void => {
      const [handle, timer] = [...armed.entries()].at(-1) ?? [];
      if (handle === undefined || timer === undefined) throw new Error("none");
      armed.delete(handle);
      timer.callback();
    },
  };
};

describe("the reveal hold (W-38, ADR-019)", () => {
  it("holds a round until its release, and tells every change", () => {
    const timers = manualTimers();
    const hold = createRevealHold(timers);
    const seen: (readonly string[])[] = [];
    hold.onChange(held => seen.push(held));
    hold.hold("a");
    expect(hold.held()).toEqual(["a"]);
    hold.release("b");
    expect(hold.held()).toEqual(["a"]);
    hold.release("a");
    expect(hold.held()).toEqual([]);
    expect(seen).toEqual([["a"], []]);
    // The cap's timer is cleared with the release.
    expect(timers.armed()).toEqual([]);
  });

  it("ends the hold at the cap, ten seconds by default", () => {
    const timers = manualTimers();
    const hold = createRevealHold(timers);
    hold.hold("a");
    expect(timers.armed()).toEqual([REVEAL_HOLD_CAP_MS]);
    expect(REVEAL_HOLD_CAP_MS).toBe(10_000);
    timers.fire();
    expect(hold.held()).toEqual([]);
  });

  it("holds rounds in flight together, each to its own deadline", () => {
    const timers = manualTimers();
    const hold = createRevealHold({ ...timers, capMs: 500 });
    const seen: (readonly string[])[] = [];
    hold.onChange(held => seen.push(held));
    hold.hold("a");
    hold.hold("b");
    expect(hold.held()).toEqual(["a", "b"]);
    expect(timers.armed()).toEqual([500, 500]);
    // Holding the same round again does not restart its cap.
    hold.hold("b");
    expect(timers.armed()).toEqual([500, 500]);
    // The game names the round it revealed: only that one goes.
    hold.release("a");
    expect(hold.held()).toEqual(["b"]);
    expect(timers.armed()).toEqual([500]);
    // b's own deadline ends b.
    timers.fire();
    expect(hold.held()).toEqual([]);
    expect(seen).toEqual([["a"], ["a", "b"], ["b"], []]);
  });

  it("releases every held round on a release that names none", () => {
    const timers = manualTimers();
    const hold = createRevealHold(timers);
    hold.expect(true);
    const seen: (readonly string[])[] = [];
    let runs = 0;
    hold.hold("a");
    hold.hold("b");
    hold.afterRelease(() => (runs += 1), "a");
    hold.afterRelease(() => (runs += 1), "b");
    hold.onChange(held => seen.push(held));
    hold.release();
    expect(hold.held()).toEqual([]);
    expect(runs).toBe(2);
    // The UI hears one change, not one per round.
    expect(seen).toEqual([[]]);
    expect(timers.armed()).toEqual([]);
    // With nothing held, it changes nothing.
    hold.release();
    expect(seen).toEqual([[]]);
  });

  it("runs afterRelease at once for a game that reveals nothing", () => {
    const hold = createRevealHold(manualTimers());
    let runs = 0;
    hold.afterRelease(() => (runs += 1), "a");
    expect(runs).toBe(1);
  });

  it("runs afterRelease once that round's reveal ended, unless cancelled", () => {
    const timers = manualTimers();
    const hold = createRevealHold(timers);
    hold.expect(true);
    let runs = 0;
    hold.hold("a");
    hold.afterRelease(() => (runs += 1), "a");
    const cancel = hold.afterRelease(() => (runs += 10), "a");
    cancel();
    expect(runs).toBe(0);
    hold.release("a");
    expect(runs).toBe(1);
    // That reveal already ended: at once.
    hold.afterRelease(() => (runs += 1), "a");
    expect(runs).toBe(2);
  });

  it("waits for a reveal that has not begun yet, then for its end", () => {
    const timers = manualTimers();
    const hold = createRevealHold(timers);
    hold.expect(true);
    let runs = 0;
    hold.afterRelease(() => (runs += 1), "a");
    expect(runs).toBe(0);
    hold.hold("a");
    // The wait's own cap gave way to the hold's.
    expect(timers.armed()).toEqual([REVEAL_HOLD_CAP_MS]);
    expect(runs).toBe(0);
    hold.release("a");
    expect(runs).toBe(1);
  });

  it("ends a wait for a reveal that never begins at the cap from the call", () => {
    const timers = manualTimers();
    const hold = createRevealHold(timers);
    hold.expect(true);
    let runs = 0;
    hold.afterRelease(() => (runs += 1), "a");
    expect(timers.armed()).toEqual([REVEAL_HOLD_CAP_MS]);
    timers.fire();
    expect(runs).toBe(1);
  });

  it("keeps a round's wait while another round's reveal begins and ends", () => {
    const timers = manualTimers();
    const hold = createRevealHold(timers);
    hold.expect(true);
    let runs = 0;
    hold.afterRelease(() => (runs += 1), "a");
    hold.hold("b");
    hold.release("b");
    expect(runs).toBe(0);
    hold.hold("a");
    hold.release("a");
    expect(runs).toBe(1);
  });

  it("ends every hold and every wait once the game reveals nothing more", () => {
    const timers = manualTimers();
    const hold = createRevealHold(timers);
    hold.expect(true);
    let runs = 0;
    hold.hold("a");
    hold.hold("c");
    hold.afterRelease(() => (runs += 1), "a");
    hold.afterRelease(() => (runs += 1), "b");
    hold.expect(false);
    expect(runs).toBe(2);
    expect(hold.held()).toEqual([]);
    expect(timers.armed()).toEqual([]);
  });
});
