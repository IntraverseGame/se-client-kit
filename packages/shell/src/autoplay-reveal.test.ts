// Autoplay and the reveal hold (W-61, W-38's `reveal` capability): the next
// start of a run waits for the interval and then for the end of the game's
// reveal of the run's own round (its `revealed`, or the cap), even when that
// reveal has not begun yet; a run stopped while it waits starts nothing when
// the reveal ends.

import { describe, expect, it } from "vitest";

import { book, harness, playRound, REQUEST } from "./fixtures/autoplay.ts";
import { BOOK_ROUND_ID } from "./fixtures/book.ts";
import { createRevealHold } from "./reveal-hold.ts";

const ROUND = BOOK_ROUND_ID;

/** A run over the reveal hold of a `reveal` game; no cap ever fires. */
const revealHarness = () => {
  const hold = createRevealHold({
    setTimeout: () => 0,
    clearTimeout: () => {},
  });
  hold.expect(true);
  const h = harness(book("idle", 1), { afterReveal: hold.afterRelease });
  return { h, hold };
};

describe("autoplay waits for the game's reveal (W-61, W-38)", () => {
  it("starts the next round only once the reveal of the result ended", async () => {
    const { h, hold } = revealHarness();
    h.run.begin(REQUEST);
    await playRound(h, 2);
    hold.hold(ROUND);
    h.fire();
    expect(h.starts).toHaveLength(1);
    hold.release(ROUND);
    expect(h.starts).toHaveLength(2);
  });

  it("waits for a reveal not begun when the interval ends (the read lands later)", async () => {
    const { h, hold } = revealHarness();
    h.run.begin(REQUEST);
    await playRound(h, 2);
    h.fire();
    expect(h.starts).toHaveLength(1);
    hold.hold(ROUND);
    expect(h.starts).toHaveLength(1);
    hold.release(ROUND);
    expect(h.starts).toHaveLength(2);
  });

  it("starts after the interval alone for a game that reveals nothing", async () => {
    const hold = createRevealHold({
      setTimeout: () => 0,
      clearTimeout: () => {},
    });
    const h = harness(book("idle", 1), { afterReveal: hold.afterRelease });
    h.run.begin(REQUEST);
    await playRound(h, 2);
    h.fire();
    expect(h.starts).toHaveLength(2);
  });

  it("starts nothing when the run stopped while it waited", async () => {
    const { h, hold } = revealHarness();
    h.run.begin(REQUEST);
    await playRound(h, 2);
    hold.hold(ROUND);
    h.fire();
    h.run.stop("player");
    hold.release();
    expect(h.starts).toHaveLength(1);
    expect(h.run.state()).toMatchObject({ kind: "stopped", reason: "player" });
  });

  it("arms nothing more while it waits on a reveal", async () => {
    const { h, hold } = revealHarness();
    h.run.begin(REQUEST);
    await playRound(h, 2);
    hold.hold(ROUND);
    h.fire();
    // The result read again while the run waits arms no second start.
    h.see(book("won", 4));
    expect(h.timers).toEqual([]);
    hold.release();
    expect(h.starts).toHaveLength(2);
  });
});
