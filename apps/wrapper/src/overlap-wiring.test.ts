// W-100 (RFC-011 sections B, E, F, and H), the Wrapper's side of overlapping
// book rounds: the results the shell releases in bet order show one after
// another, each for its least time; a result that failed a check, or that has
// nothing to show, is skipped; a round the page gave up shows as canceled with
// its note; the menu's list holds ended rounds only, newest first; a start's
// `ROUND_ACTIVE` while the page's own rounds are in flight replaces nothing and
// is worded as the page's own; and with depth 1 there is no overlap view.

import type {
  RoundResult,
  RoundState,
  ValidSnapshotV2,
} from "@intraverse/se-client-shell";
import { describe, expect, it } from "vitest";

import { createFakeSession, validSnapshot } from "./fixtures/fake-session.ts";
import { flush } from "./fixtures/flush.ts";
import { manualTimers } from "./fixtures/manual-timers.ts";
import {
  RECENT_ROUNDS,
  RESULT_SHOW_MS,
  wireOverlap,
} from "./overlap-wiring.ts";
import { isRoundsFull } from "./rounds-full.ts";
import type { OverlapView } from "./view-options.ts";

const WON = validSnapshot("book-playback-won-rtp");
const STARTING = validSnapshot("book-signed-start-awaiting");

/** `snapshot` as round `roundId`'s. */
const snapshotOf = (
  roundId: string,
  snapshot: ValidSnapshotV2 = WON,
): ValidSnapshotV2 => Object.assign(structuredClone(snapshot), { roundId });

const roundOf = (
  roundId: string,
  more: Partial<RoundState> = {},
): RoundState => ({
  roundId,
  bet: { value: "100", unit: "EUR" },
  verdict: "ready",
  outOfSync: false,
  cashOutOffered: false,
  over: true,
  seeded: {
    ruleSet: "player-seed",
    kind: "book",
    stage: "started",
    revealChecked: false,
  },
  ...more,
});

const resultOf = (
  roundId: string,
  more: Partial<RoundState> = {},
): RoundResult => ({
  round: roundOf(roundId, more),
  snapshot: snapshotOf(roundId),
});

/** No kept evidence carries a fragment here. */
const FRAGMENTS: readonly string[] = [];

/** The overlap wiring on a fake session of depth `depth`, and what it shows. */
const wired = (depth = 8, kept: readonly string[] = []) => {
  const fake = createFakeSession();
  fake.overlap.setDepth(depth);
  const timers = manualTimers();
  const shown: (OverlapView | undefined)[] = [];
  const calling: boolean[] = [];
  const wiring = wireOverlap(fake.session, timers, {
    show: view => shown.push(view),
    evidence: () => ({ rounds: () => kept, fragment: () => FRAGMENTS[0] }),
    calling: inFlight => calling.push(inFlight),
  });
  const last = (): OverlapView | undefined => shown.at(-1);
  return { fake, timers, wiring, last, calling };
};

describe("the bar's result queue (W-100, RFC-011 section F)", () => {
  it("shows released results one after another, each for its least time", () => {
    const { fake, timers, last } = wired();
    fake.overlap.release(resultOf("round-a"));
    fake.overlap.release(resultOf("round-b"));
    expect(last()?.result?.roundId).toBe("round-a");
    timers.advance(RESULT_SHOW_MS - 1);
    expect(last()?.result?.roundId).toBe("round-a");
    timers.advance(1);
    expect(last()?.result?.roundId).toBe("round-b");
    timers.advance(RESULT_SHOW_MS);
    // No result waits: the bar shows the last round's state again.
    expect(last()?.result).toBeUndefined();
  });

  it("tells the shell each result it showed, only once it shows it, so the record may leave (RFC-011 section H)", () => {
    const { fake, timers } = wired();
    fake.overlap.release(resultOf("round-a"));
    fake.overlap.release(resultOf("round-b"));
    expect(fake.overlap.shown).toEqual(["round-a"]);
    timers.advance(RESULT_SHOW_MS);
    expect(fake.overlap.shown).toEqual(["round-a", "round-b"]);
  });

  it("shows the newest of a press's rounds at once, the others counted as shown (W-104)", () => {
    const { fake, timers, last } = wired();
    fake.overlap.release(resultOf("ball-a", { batch: "p" }));
    fake.overlap.release(resultOf("ball-b", { batch: "p" }));
    fake.overlap.release(resultOf("ball-c", { batch: "p" }));
    expect(last()?.result?.roundId).toBe("ball-c");
    expect(fake.overlap.shown).toEqual(["ball-a", "ball-b", "ball-c"]);
    // A round of no press still waits its turn, and keeps bet order.
    fake.overlap.release(resultOf("single"));
    fake.overlap.release(resultOf("ball-d", { batch: "p" }));
    expect(last()?.result?.roundId).toBe("ball-c");
    timers.advance(RESULT_SHOW_MS);
    expect(last()?.result?.roundId).toBe("single");
    timers.advance(RESULT_SHOW_MS);
    expect(last()?.result?.roundId).toBe("ball-d");
  });

  it("lets a press's round wait its turn when the newer one has no total to cover it", () => {
    const { fake, timers, last } = wired();
    fake.overlap.release(resultOf("ball-a", { batch: "p" }));
    // Given up: canceled, it adds nothing, so it covers nothing.
    fake.overlap.release({
      round: roundOf("ball-b", { batch: "p", over: false, givenUp: true }),
      snapshot: snapshotOf("ball-b", STARTING),
    });
    expect(last()?.result?.roundId).toBe("ball-a");
    expect(last()?.result?.total?.payout.value).toBe(WON.payout?.value);
    timers.advance(RESULT_SHOW_MS);
    expect(last()?.result?.roundId).toBe("ball-b");
  });

  it("skips a round that failed a check, and one with nothing to show", () => {
    const { fake, last } = wired();
    fake.overlap.release(resultOf("round-failed", { verdict: "failed" }));
    fake.overlap.release({
      round: roundOf("round-open", { over: false }),
      snapshot: snapshotOf("round-open", STARTING),
    });
    // No result shows, but the places are told again: each skip freed one.
    expect(last()).toBeDefined();
    expect(last()?.result).toBeUndefined();
    // Neither shows a result: their records need not wait for one.
    expect(fake.overlap.shown).toEqual(["round-failed", "round-open"]);
  });

  it("shows a round the page gave up as canceled, with its note", () => {
    const { fake, last } = wired();
    fake.overlap.release({
      round: roundOf("round-late", { over: false, givenUp: true }),
      snapshot: snapshotOf("round-late", STARTING),
    });
    expect(last()?.result?.givenUp).toBe(true);
    expect(last()?.result?.snapshot.status).toBe("canceled");
  });

  it("is full while the rounds in flight hold every place of the depth", () => {
    const { fake, wiring, last } = wired(2);
    fake.overlap.setInFlight(["round-a"]);
    wiring.changed();
    expect(last()?.full).toBe(false);
    fake.overlap.setInFlight(["round-a", "round-b"]);
    wiring.changed();
    expect(last()?.full).toBe(true);
  });

  it("reads the shell's count: ended rounds queued behind a slow first round make the Bet control full (F9)", () => {
    const { fake, wiring, last } = wired(3);
    fake.overlap.setInFlight(["round-slow"]);
    wiring.changed();
    expect(last()?.full).toBe(false);
    // Two later rounds ended, queued behind the slow one: no result released.
    fake.overlap.setQueued(2);
    wiring.changed();
    expect(last()?.full).toBe(true);
  });

  it("reads the shell's refusal of a free bet: any round in flight (F10)", () => {
    const { fake, wiring, last } = wired(8);
    wiring.changed();
    expect(last()?.fullForFree).toBe(false);
    fake.overlap.setInFlight(["round-a"]);
    wiring.changed();
    expect(last()?.full).toBe(false);
    expect(last()?.fullForFree).toBe(true);
  });

  it("shows the overlap view as soon as the hello fixes the depth, after a bet sent before it", () => {
    const { fake, last } = wired(1);
    fake.overlap.setInFlight(["round-a"]);
    expect(last()).toBeUndefined();
    // No read comes: the depth alone moves the Bet control.
    fake.overlap.fixDepth(8);
    expect(last()?.full).toBe(false);
  });

  it("counts a result waiting to show as a place taken (RFC-011 section H)", () => {
    const { fake, wiring, last } = wired(2);
    // One shows, one waits behind it, one round is in flight: full.
    fake.overlap.release(resultOf("round-a"));
    fake.overlap.release(resultOf("round-b"));
    fake.overlap.setInFlight(["round-c"]);
    wiring.changed();
    expect(last()?.full).toBe(true);
  });

  it("has no overlap view at depth 1", () => {
    const { wiring, last } = wired(1);
    wiring.changed();
    expect(wiring.on()).toBe(false);
    expect(last()).toBeUndefined();
  });
});

describe("the menu's recent rounds (W-100, RFC-011 section H)", () => {
  it("lists ended rounds newest first, never a round in flight", () => {
    const { fake, wiring, last } = wired(8, ["round-1", "round-2", "round-3"]);
    fake.overlap.setInFlight(["round-3"]);
    wiring.changed();
    expect(last()?.recent()).toEqual(["round-2", "round-1"]);
  });

  it("lists at most the newest RECENT_ROUNDS", () => {
    const kept = Array.from({ length: 15 }, (_, i) => `round-${String(i)}`);
    const { wiring, last } = wired(8, kept);
    wiring.changed();
    expect(last()?.recent()).toHaveLength(RECENT_ROUNDS);
    expect(last()?.recent()[0]).toBe("round-14");
  });
});

describe("parallel starts and the rounds-full notice (W-100, RFC-011 section E)", () => {
  it("runs starts beside each other and says a call is in flight until all settle", async () => {
    const { wiring, calling } = wired();
    const answers: string[] = [];
    let first: (() => void) | undefined;
    wiring.start(
      () =>
        new Promise(resolve => {
          first = () => resolve({ kind: "network" });
        }),
      read => answers.push(`a:${read.kind}`),
      () => answers.push("a:failed"),
    );
    wiring.start(
      () => Promise.resolve({ kind: "network" }),
      read => answers.push(`b:${read.kind}`),
      () => answers.push("b:failed"),
    );
    await flush();
    expect(answers).toEqual(["b:network"]);
    expect(calling.at(-1)).toBe(true);
    first?.();
    await flush();
    expect(answers).toEqual(["b:network", "a:network"]);
    expect(calling.at(-1)).toBe(false);
  });

  it("words a ROUND_ACTIVE of the page's own rounds as rounds full, replacing nothing", () => {
    const { fake, wiring } = wired();
    fake.overlap.setInFlight(["round-a"]);
    const read = wiring.notice({
      kind: "problem",
      problem: { code: "ROUND_ACTIVE", retryable: false, snapshot: WON },
    });
    expect(read).toEqual({
      kind: "problem",
      problem: { code: "ROUND_ACTIVE", retryable: false },
    });
    expect(isRoundsFull((read as { readonly problem: object }).problem)).toBe(
      true,
    );
  });

  it("leaves a ROUND_ACTIVE with no round of the page in flight as it is", () => {
    const { wiring } = wired();
    const original = {
      kind: "problem" as const,
      problem: { code: "ROUND_ACTIVE", retryable: false, snapshot: WON },
    };
    const read = wiring.notice(original);
    expect(read).toBe(original);
    expect(isRoundsFull(original.problem)).toBe(false);
  });
});
