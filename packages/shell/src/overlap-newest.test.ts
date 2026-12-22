// RFC-011 section B, W-100: which round is the newest, and the bets sent before
// the game's `hello` fixed the depth, on the overlap's own rules over stand-in
// rounds. The session-level behaviour is overlap-give-up.test.ts's.

import { describe, expect, it } from "vitest";

import { snapshot } from "./fixtures/vectors.ts";
import type { BetTicket } from "./overlap-types.ts";
import { createOverlap, OVERLAP_MAX_DEPTH } from "./session-overlap.ts";
import type { RoundResult, SessionRound } from "./session-round.ts";

/** An absent value, read without writing `undefined` (no-useless-undefined). */
const NONE: { readonly value?: never } = {};

/** A stand-in round: in flight until `end`. */
const standIn = (
  roundId: string,
): { readonly flow: SessionRound; readonly end: () => void } => {
  let live = true;
  const flow = {
    roundId,
    inFlight: () => live,
    reconsider: () => {},
  } as unknown as SessionRound;
  return {
    flow,
    end: () => {
      live = false;
    },
  };
};

/**
 * A round of the vendored vectors' round whose result came from its start's
 * answer: over for the page, its latest Snapshot still `starting`.
 */
const endedWithResult = (): SessionRound => {
  const open = snapshot("starting");
  return {
    roundId: open.roundId,
    bet: { value: "100", unit: "EUR" },
    verdict: () => ({ state: "ready" }),
    unconfirmed: () => NONE.value,
    pending: () => NONE.value,
    result: () => ({ status: "won", payout: open.bet.balance }),
    latest: () => open,
    lastOpen: () => open,
    phase: () => "open",
    cashOutOffered: () => false,
    seeded: () => NONE.value,
    over: () => true,
    givenUp: () => false,
    endedAtReceipt: () => false,
    inFlight: () => false,
    reconsider: () => {},
  } as unknown as SessionRound;
};

/** An overlap with no bridge mounted; `keepsMany` as given. */
const overlapOf = (keepsMany = true) =>
  createOverlap({
    bridge: () => NONE.value,
    closed: () => false,
    playback: () => true,
    keepsMany: () => keepsMany,
  });

/** The overlap fixed at `OVERLAP_MAX_DEPTH`, as after a `hello` with `overlap`. */
const fixedAtDepth = () => {
  const overlap = overlapOf();
  overlap.capable(["overlap"]);
  expect(overlap.fix()).toBe(OVERLAP_MAX_DEPTH);
  return overlap;
};

const newestOf = (tickets: readonly BetTicket[]): boolean[] =>
  tickets.map(ticket => ticket.newest?.() ?? true);

describe("the newest round (RFC-011 section B)", () => {
  it("a later bet not answered yet does not count", () => {
    const overlap = fixedAtDepth();
    const first = overlap.bet();
    const second = overlap.bet();
    first.hold(standIn("a").flow);
    expect(newestOf([first, second])).toEqual([true, true]);
  });

  it("a later round held makes an earlier one not the newest, also once it ended", () => {
    const overlap = fixedAtDepth();
    const first = overlap.bet();
    const second = overlap.bet();
    first.hold(standIn("a").flow);
    const later = standIn("b");
    later.end();
    second.hold(later.flow);
    second.done();
    expect(newestOf([first, second])).toEqual([false, true]);
  });

  it("a round that stopped being the newest never is again", () => {
    // Two bets before the depth is fixed, then a game without `overlap`.
    const overlap = overlapOf();
    const first = overlap.bet();
    const second = overlap.bet();
    first.hold(standIn("a").flow);
    second.hold(standIn("b").flow);
    expect(newestOf([first, second])).toEqual([false, true]);
    overlap.capable([]);
    expect(overlap.fix()).toBe(1);
    expect(newestOf([first, second])).toEqual([false, true]);
    // A bet at depth 1 is the newest, as today.
    const third = overlap.bet();
    third.hold(standIn("c").flow);
    expect(newestOf([third])).toEqual([true]);
  });
});

describe("a bet sent before the depth is fixed (RFC-011 section B)", () => {
  it("the page takes one place until the depth is fixed", () => {
    const overlap = overlapOf();
    expect(overlap.full(false)).toBe(false);
    overlap.bet().hold(standIn("a").flow);
    expect(overlap.depth()).toBe(1);
    expect(overlap.full(false)).toBe(true);
  });

  it("at depth 8 its round is adopted as the first held round in bet order", () => {
    const overlap = overlapOf();
    overlap.bet().hold(standIn("a").flow);
    overlap.capable(["overlap"]);
    expect(overlap.fix()).toBe(OVERLAP_MAX_DEPTH);
    expect(overlap.ids()).toEqual(["a"]);
    overlap.bet().hold(standIn("b").flow);
    expect(overlap.ids()).toEqual(["a", "b"]);
    expect(overlap.full(false)).toBe(false);
  });

  it("a round that already ended is not adopted: it was shown as today's", () => {
    const overlap = overlapOf();
    const told: RoundResult[] = [];
    overlap.onResult(result => told.push(result));
    const round = standIn("a");
    overlap.bet().hold(round.flow);
    // It ends with nothing else happening before the hello.
    round.end();
    overlap.capable(["overlap"]);
    expect(overlap.fix()).toBe(OVERLAP_MAX_DEPTH);
    expect(told).toEqual([]);
    expect(overlap.ids()).toEqual([]);
    expect(overlap.taken()).toBe(0);
  });

  it.each([
    ["its answer came before the hello", (ticket: BetTicket) => ticket.done()],
    [
      "it ended with nothing else happening before the hello",
      (_ticket: BetTicket) => {},
    ],
  ])(
    "a round that ended before the depth was fixed is not held at depth 8: %s",
    (_, before) => {
      const overlap = overlapOf();
      const flow = endedWithResult();
      const ticket = overlap.bet();
      ticket.hold(flow);
      before(ticket);
      overlap.capable(["overlap"]);
      expect(overlap.fix()).toBe(OVERLAP_MAX_DEPTH);
      // Its result is kept, and a read that shows it over goes as today.
      expect(overlap.round(flow).result?.status).toBe("won");
      const over = snapshot("won");
      expect(overlap.heldBack(over)).toBeUndefined();
      expect(overlap.routed(over)).toBe(false);
      expect(overlap.taken()).toBe(0);
    },
  );

  it("at depth 1 the session goes on as today: nothing is queued", () => {
    const overlap = overlapOf(false);
    overlap.bet().hold(standIn("a").flow);
    overlap.capable(["overlap"]);
    expect(overlap.fix()).toBe(1);
    expect(overlap.on()).toBe(false);
    expect(overlap.ids()).toEqual([]);
    expect(overlap.taken()).toBe(0);
  });
});

/** A round over for the page with its result, as round `roundId`. */
const ended = (roundId: string): SessionRound => ({
  ...endedWithResult(),
  roundId,
});

describe("a press's label (W-104)", () => {
  it("is given back with each of its rounds' results, and none without one", () => {
    const overlap = fixedAtDepth();
    const told: RoundResult[] = [];
    overlap.onResult(result => told.push(result));
    overlap.bet("press-1").hold(ended("a"));
    overlap.bet("press-1").hold(ended("b"));
    overlap.bet().hold(ended("c"));
    expect(told.map(({ round }) => [round.roundId, round.batch])).toEqual([
      ["a", "press-1"],
      ["b", "press-1"],
      ["c", undefined],
    ]);
  });
});
