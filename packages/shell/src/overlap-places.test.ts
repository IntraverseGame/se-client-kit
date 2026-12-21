// W-100: `places()` is the shell's own count of the places
// of the depth still free: the rounds in flight, the ended rounds queued behind
// an earlier one, and the released results not yet shown each hold one.

import { describe, expect, it } from "vitest";

import { runClock } from "./fixtures/clock-run.ts";
import { deferred } from "./fixtures/fake-play.ts";
import { otherRound, overlapping, receiveFor } from "./fixtures/overlap.ts";
import { settleMany } from "./fixtures/play-session.ts";
import { BET } from "./fixtures/seeded-session.ts";

describe("the places free (W-100)", () => {
  it("is the depth with no round, and one less for each round in flight", async () => {
    const { opened, session } = await overlapping();
    expect(session.places()).toBe(8);
    for (let bet = 0; bet < 3; bet += 1) {
      opened.play.answer("startRound", deferred().responder);
      void session.start(BET);
    }
    await settleMany();
    expect(session.inFlight().count).toBe(3);
    expect(session.places()).toBe(5);
  });

  it("stays below the depth for an ended round whose result has not shown, and never below 0", async () => {
    const ctx = await overlapping();
    const { opened, session, engine: first, results } = ctx;
    const second = otherRound();
    opened.play.answer("startRound", first.start, second.start);
    const receive = receiveFor(first, second);
    opened.play.answer("submitPlayerStart", receive, receive);
    for (let index = 0; index < 4; index += 1) {
      opened.play.answer("getSnapshot", deferred().responder);
    }
    await runClock(
      opened.clock,
      Promise.all([session.start(BET), session.start(BET)]),
    );
    // Nothing is in flight, yet both released results still hold a place.
    expect(session.inFlight().count).toBe(0);
    expect(results).toHaveLength(2);
    expect(session.places()).toBe(6);
    expect(session.full()).toBe(false);
    session.resultShown(first.roundId);
    expect(session.places()).toBe(7);
    session.resultShown(second.roundId);
    expect(session.places()).toBe(8);
  });

  it("is 0, not negative, when every place is taken", async () => {
    const { opened, session } = await overlapping();
    for (let bet = 0; bet < 8; bet += 1) {
      opened.play.answer("startRound", deferred().responder);
      void session.start(BET);
    }
    await settleMany();
    expect(session.places()).toBe(0);
    expect(session.full()).toBe(true);
  });
});
