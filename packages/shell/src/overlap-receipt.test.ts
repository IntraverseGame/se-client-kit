// RFC-011 sections D and F, W-100 (decided 2026-12-14): a book round whose
// receipt is accepted while its start's answer gives no result ends for the
// page at its receipt once it is not the newest round (a newer bet's round is
// held), since no read can show it; it is released in bet order with no
// amount, and frees its place once shown. The newest round still waits for the
// read (W-86), and at depth 1 nothing changes.

import { describe, expect, it } from "vitest";

import { runClock } from "./fixtures/clock-run.ts";
import { pass } from "./fixtures/early-result.ts";
import { deferred, lost, type Responder } from "./fixtures/fake-play.ts";
import { otherRound, overlapping, receiveFor } from "./fixtures/overlap.ts";
import { settleMany } from "./fixtures/play-session.ts";
import type { Engine } from "./fixtures/seeded-engine-types.ts";
import { createEngine } from "./fixtures/seeded-engine.ts";
import { BET } from "./fixtures/seeded-session.ts";
import { OVERLAP_MAX_DEPTH } from "./session-overlap.ts";

const ROUND_PREFIX = "01927c5e-8b3a-7f21-9c4d-0000000000";

/** A round of the session with a numbered id. */
const engineAt = (n: number): Engine =>
  createEngine({ kind: "book", roundId: `${ROUND_PREFIX}${10 + n}` });

/** A start's answer: lost for `silent`'s round, `other`'s receipt for any other. */
const silentFor =
  (silent: Engine, other: Engine): Responder =>
  request =>
    request.path.includes(silent.roundId)
      ? lost(request)
      : receiveFor(other)(request);

/** A start's answer for whichever of `engines` it names: a receipt, no result. */
const noResultFor =
  (engines: readonly Engine[]): Responder =>
  request => {
    const named = engines.find(one => request.path.includes(one.roundId));
    if (named === undefined) throw new Error("fixture: no such round");
    return named.receive(1)(request);
  };

describe("a round whose receipt comes with no result (RFC-011 section D)", () => {
  it("ends at its receipt when it is not the newest, and is released in bet order with no amount", async () => {
    const ctx = await overlapping();
    const { opened, session, engine: first, results } = ctx;
    const second = otherRound();
    const gate = deferred();
    opened.play.answer("startRound", first.start, second.start);
    opened.play.answer("submitPlayerStart", gate.responder);
    opened.play.answer("submitPlayerStart", receiveFor(second));
    // Every read shows the newest round, the second, over.
    for (let read = 0; read < 20; read += 1) {
      opened.play.answer("getSnapshot", second.read("won"));
    }
    const bets = [session.start(BET), session.start(BET)];
    await pass(ctx, 1_000);
    expect(session.inFlight().roundIds).toEqual([first.roundId]);
    expect(results).toEqual([]);
    // The first's receipt is accepted, with no `draw` and no `payout`.
    gate.release(first.receive(1));
    await pass(ctx, 1_000);
    await Promise.all(bets);
    expect(session.inFlight().count).toBe(0);
    expect(results.map(result => result.round.roundId)).toEqual([
      first.roundId,
      second.roundId,
    ]);
    expect(results[0]?.round.endedAtReceipt).toBe(true);
    expect(results[0]?.round.result).toBeUndefined();
    expect(results[0]?.round.givenUp).toBeUndefined();
    expect(results[1]?.round.endedAtReceipt).toBeUndefined();
    expect(ctx.failed).toEqual([]);
  });

  it("a round whose receipt says late is released in bet order, with its refusal (W-86)", async () => {
    const ctx = await overlapping();
    const { opened, session, engine: first, results } = ctx;
    const second = otherRound();
    const gate = deferred();
    opened.play.answer("startRound", first.start, second.start);
    opened.play.answer("submitPlayerStart", gate.responder);
    opened.play.answer("submitPlayerStart", receiveFor(second));
    for (let read = 0; read < 20; read += 1) {
      opened.play.answer("getSnapshot", second.read("won"));
    }
    const bets = [session.start(BET), session.start(BET)];
    await pass(ctx, 1_000);
    expect(results).toEqual([]);
    // The first's receipt: the start came too late, the stake is returned.
    gate.release(first.receive(2));
    await pass(ctx, 1_000);
    await Promise.all(bets);
    expect(results.map(result => result.round.roundId)).toEqual([
      first.roundId,
      second.roundId,
    ]);
    expect(results[0]?.round.seeded).toMatchObject({
      stage: "refused",
      refusal: "late",
    });
    expect(results[0]?.round.result).toBeUndefined();
    expect(session.inFlight().count).toBe(0);
  });

  it("a round whose start deadline passes with no receipt, not the newest, ends at once with no result: no refund claimed, no read awaited (RFC-011 section F)", async () => {
    const ctx = await overlapping();
    const { opened, session, engine: first, results } = ctx;
    const second = otherRound();
    opened.play.answer("startRound", first.start, second.start);
    // No receipt ever comes for the first: every send of its start is lost.
    for (let send = 0; send < 400; send += 1) {
      opened.play.answer("submitPlayerStart", silentFor(first, second));
    }
    // No read ever answers: the first must not wait for one.
    for (let read = 0; read < 400; read += 1) {
      opened.play.answer("getSnapshot", deferred().responder);
    }
    const bets = [session.start(BET), session.start(BET)];
    await runClock(opened.clock, Promise.all(bets), 1_000);
    while (opened.clock.now() < first.deadline() * 1000) {
      // oxlint-disable-next-line no-await-in-loop -- one turn of the clock at a time
      await pass(ctx, 10_000);
    }
    await pass(ctx, 1_000);
    // Out of flight at its deadline, and the second's result comes through.
    expect(session.inFlight().count).toBe(0);
    expect(results.map(result => result.round.roundId)).toEqual([
      first.roundId,
      second.roundId,
    ]);
    expect(results[0]?.round.seeded).toMatchObject({
      stage: "refused",
      refusal: "late",
    });
    expect(results[0]?.round.seeded?.receipt).toBeUndefined();
    expect(results[0]?.round.result).toBeUndefined();
    // Decision 19's state: nothing proves the start was refused.
    expect(results[0]?.round.endedAtReceipt).toBe(true);
  });

  it("the newest round whose start deadline passes with no receipt is read before it is shown (W-86)", async () => {
    const ctx = await overlapping();
    const { opened, session, engine, results } = ctx;
    const read = deferred();
    opened.play.answer("startRound", engine.start);
    for (let send = 0; send < 400; send += 1) {
      opened.play.answer("submitPlayerStart", lost);
    }
    let ask: (() => void) | undefined;
    const asked = new Promise<void>(resolve => {
      ask = resolve;
    });
    opened.play.answer("getSnapshot", request => {
      ask?.();
      return read.responder(request);
    });
    void session.start(BET);
    await runClock(opened.clock, asked, 1_000);
    await settleMany();
    // Past the deadline, the read is out: nothing is shown yet.
    expect(opened.clock.now()).toBeGreaterThanOrEqual(engine.deadline() * 1000);
    expect(results).toEqual([]);
    expect(session.inFlight().count).toBe(1);
    read.release(engine.read("won"));
    await pass(ctx, 1_000);
    expect(results.map(result => result.round.roundId)).toEqual([
      engine.roundId,
    ]);
    expect(results[0]?.round.seeded).toMatchObject({
      stage: "refused",
      refusal: "late",
    });
    // A read that shows it over settles it: not decision 19's state.
    expect(results[0]?.round.endedAtReceipt).toBeUndefined();
  });

  it("the newest at its deadline is read even when a newer bet's round is held meanwhile, then ends with no result (RFC-011 section F, decision 21)", async () => {
    const ctx = await overlapping();
    const { opened, session, engine: first, results } = ctx;
    const second = otherRound();
    const read = deferred();
    opened.play.answer("startRound", first.start, second.start);
    for (let send = 0; send < 400; send += 1) {
      opened.play.answer("submitPlayerStart", silentFor(first, second));
    }
    let ask: (() => void) | undefined;
    const asked = new Promise<void>(resolve => {
      ask = resolve;
    });
    opened.play.answer("getSnapshot", request => {
      ask?.();
      return read.responder(request);
    });
    void session.start(BET);
    await runClock(opened.clock, asked, 1_000);
    // The first was the newest at its deadline; a newer bet goes during its read.
    await session.start(BET);
    await settleMany();
    // The second's result waits behind the first, which waits for its read.
    expect(session.inFlight().roundIds).toEqual([first.roundId]);
    expect(results).toEqual([]);
    // A read that does not show it over, with no receipt: no refund claimed.
    read.release(first.read("waiting"));
    await pass(ctx, 1_000);
    expect(results.map(result => result.round.roundId)).toEqual([
      first.roundId,
      second.roundId,
    ]);
    expect(results[0]?.round.seeded).toMatchObject({
      stage: "refused",
      refusal: "late",
    });
    expect(results[0]?.round.endedAtReceipt).toBe(true);
  });

  it("the newest waits for the read; it ends once a newer bet's round is held", async () => {
    const ctx = await overlapping();
    const { opened, session, engine: first, results } = ctx;
    const second = otherRound();
    opened.play.answer("startRound", first.start);
    opened.play.answer("submitPlayerStart", first.receive(1));
    for (let read = 0; read < 10; read += 1) {
      opened.play.answer("getSnapshot", first.read("waiting"));
    }
    void session.start(BET);
    await pass(ctx, 2_000);
    // The newest round: a read may still show it over (W-86).
    expect(session.inFlight().roundIds).toEqual([first.roundId]);
    expect(session.round()?.endedAtReceipt).toBeUndefined();
    // A newer bet's round is held: the first is no longer the newest.
    opened.play.answer("startRound", second.start);
    opened.play.answer("submitPlayerStart", deferred().responder);
    void session.start(BET);
    await settleMany();
    expect(session.inFlight().roundIds).toEqual([second.roundId]);
    expect(results.map(result => result.round.roundId)).toEqual([
      first.roundId,
    ]);
    expect(results[0]?.round.endedAtReceipt).toBe(true);
  });

  it("never blocks the queue: the depth's places come back once the results show", async () => {
    const ctx = await overlapping();
    const { opened, session, results } = ctx;
    const newest = engineAt(OVERLAP_MAX_DEPTH - 1);
    const rounds = [
      ...Array.from({ length: OVERLAP_MAX_DEPTH - 1 }, (_, n) => engineAt(n)),
      newest,
    ];
    for (const engine of rounds) {
      opened.play.answer("startRound", engine.start);
      opened.play.answer("submitPlayerStart", noResultFor(rounds));
    }
    for (let read = 0; read < 40; read += 1) {
      opened.play.answer("getSnapshot", newest.read("waiting"));
    }
    const bets = rounds.map(() => session.start(BET));
    await pass(ctx, 2_000);
    await Promise.all(bets);
    // Every round but the newest ended at its receipt and was released.
    expect(session.inFlight().roundIds).toEqual([newest.roundId]);
    expect(results).toHaveLength(OVERLAP_MAX_DEPTH - 1);
    expect(session.full()).toBe(true);
    for (const result of results) session.resultShown(result.round.roundId);
    expect(session.full()).toBe(false);
    const next = engineAt(OVERLAP_MAX_DEPTH);
    opened.play.answer("startRound", next.start);
    opened.play.answer("submitPlayerStart", deferred().responder);
    void session.start(BET);
    await settleMany();
    expect(session.inFlight().roundIds).toEqual([next.roundId]);
  });

  it("at depth 1 nothing changes: the round waits for the read", async () => {
    const ctx = await overlapping([]);
    const { opened, session, engine } = ctx;
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive(1));
    for (let read = 0; read < 10; read += 1) {
      opened.play.answer("getSnapshot", engine.read("waiting"));
    }
    void session.start(BET);
    await pass(ctx, 2_000);
    expect(session.round()?.endedAtReceipt).toBeUndefined();
    expect(session.round()?.over).toBe(false);
  });
});
