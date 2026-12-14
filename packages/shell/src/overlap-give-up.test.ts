// RFC-011 section B, W-84, W-88: giving a round up. A round that is not the
// newest and shows no commitment within W-84's wait (30 s, `COMMITMENT_WAIT_MS`)
// is given up and never signed, even when its commitment shows later; the
// newest round still takes a late commitment up (W-86). After a failed check,
// no bet goes, every round in flight not yet signed is given up, and a round
// already signed is still followed to its result.

import { describe, expect, it } from "vitest";

import { lateCommitment, pass } from "./fixtures/early-result.ts";
import { deferred, type Responder } from "./fixtures/fake-play.ts";
import {
  beforeHello,
  otherRound,
  overlapping,
  receiveFor,
} from "./fixtures/overlap.ts";
import { problem409, settleMany } from "./fixtures/play-session.ts";
import { createEngine } from "./fixtures/seeded-engine.ts";
import { BET } from "./fixtures/seeded-session.ts";
import { vectorInput } from "./fixtures/vectors.ts";

const THIRD_ROUND_ID = "01927c5e-8b3a-7f21-9c4d-000000000002";

describe("giving a round up (RFC-011 section B)", () => {
  it("a round behind a newer one in flight is given up after W-84's wait, and never signed when its commitment shows while it is still queued", async () => {
    const ctx = await overlapping();
    const { opened, session, engine: first, results } = ctx;
    const second = otherRound();
    const third = createEngine({ kind: "book", roundId: THIRD_ROUND_ID });
    const firstGate = deferred();
    const thirdGate = deferred();
    opened.play.answer("startRound", first.start, second.startBare);
    opened.play.answer("startRound", third.start);
    opened.play.answer("submitPlayerStart", firstGate.responder);
    opened.play.answer("submitPlayerStart", thirdGate.responder);
    // Every read shows the session's newest open round: the third.
    for (let read = 0; read < 40; read += 1) {
      opened.play.answer("getSnapshot", third.read("waiting"));
    }
    const bets = [session.start(BET), session.start(BET), session.start(BET)];
    // W-84's wait (30 s of polls with its backoff) runs out for the second.
    await pass(ctx, 40_000);
    expect(session.inFlight().roundIds).toEqual([first.roundId, third.roundId]);
    // Still queued behind the first, unfinished: a full engine's answer
    // embeds the second round with its commitment.
    opened.play.answer(
      "startRound",
      problem409({
        ...vectorInput("problem-round-active"),
        snapshot: second.snapshot("waiting"),
      }),
    );
    expect(await session.start(BET)).toMatchObject({ kind: "problem" });
    await pass(ctx, 1_000);
    const signed = (): string[] =>
      opened.play.sent("submitPlayerStart").map(r => r.path);
    expect(signed().some(path => path.includes(second.roundId))).toBe(false);
    // The two others end; the results come in bet order.
    firstGate.release(receiveFor(first));
    thirdGate.release(receiveFor(third));
    await pass(ctx, 2_000);
    await Promise.all(bets);
    expect(signed()).toHaveLength(2);
    expect(results.map(result => result.round.roundId)).toEqual([
      first.roundId,
      second.roundId,
      third.roundId,
    ]);
    expect(results[1]?.round.givenUp).toBe(true);
    expect(results[1]?.round.result).toBeUndefined();
    expect(ctx.failed).toEqual([]);
  });

  it("a later round that already ended still makes an earlier one not the newest: past its wait it is given up, and never signed when its commitment shows", async () => {
    const ctx = await overlapping();
    const { opened, session, engine: first, results } = ctx;
    const second = otherRound();
    const late = lateCommitment(first);
    opened.play.answer("startRound", first.startBare, second.start);
    opened.play.answer("submitPlayerStart", receiveFor(second, first));
    opened.play.answer("submitPlayerStart", receiveFor(second, first));
    for (let read = 0; read < 60; read += 1) {
      opened.play.answer("getSnapshot", late.responder);
    }
    const bets = [session.start(BET), session.start(BET)];
    await pass(ctx, 35_000);
    // The second ended, and the page holds it: the first is not the newest,
    // and is given up at the end of its wait (decided 2026-12-14).
    expect(session.inFlight().roundIds).toEqual([]);
    late.show();
    await session.read();
    await pass(ctx, 2_000);
    await Promise.all(bets);
    const signed = opened.play.sent("submitPlayerStart").map(r => r.path);
    expect(signed.some(path => path.includes(first.roundId))).toBe(false);
    expect(results.map(result => result.round.roundId)).toEqual([
      first.roundId,
      second.roundId,
    ]);
    expect(results[0]?.round.givenUp).toBe(true);
  });

  it("a later bet not yet answered leaves an earlier round the newest: it waits on and takes its late commitment", async () => {
    const ctx = await overlapping();
    const { opened, session, engine: first } = ctx;
    const late = lateCommitment(first);
    const unanswered = deferred();
    opened.play.answer("startRound", first.startBare, unanswered.responder);
    opened.play.answer("submitPlayerStart", receiveFor(first));
    for (let read = 0; read < 60; read += 1) {
      opened.play.answer("getSnapshot", late.responder);
    }
    const one = session.start(BET);
    void session.start(BET);
    await pass(ctx, 35_000);
    // The second bet holds no round: the first is still the newest.
    expect(session.inFlight().roundIds).toEqual([first.roundId]);
    late.show();
    await session.read();
    await pass(ctx, 2_000);
    await one;
    const signed = opened.play.sent("submitPlayerStart").map(r => r.path);
    expect(signed.some(path => path.includes(first.roundId))).toBe(true);
  });

  it("decides only at its events: reads after the wait give nothing up, a newer round held does", async () => {
    const ctx = await overlapping();
    const { opened, session, engine: first } = ctx;
    const second = otherRound();
    opened.play.answer("startRound", first.startBare);
    for (let read = 0; read < 60; read += 1) {
      opened.play.answer("getSnapshot", first.read("bare"));
    }
    void session.start(BET);
    await pass(ctx, 35_000);
    // The newest round past its wait: reads in between change nothing.
    for (let read = 0; read < 3; read += 1) {
      // oxlint-disable-next-line no-await-in-loop -- one read at a time
      await session.read();
      expect(session.round()?.givenUp).toBeUndefined();
    }
    expect(session.inFlight().roundIds).toEqual([first.roundId]);
    // A newer round is held: the first, past its wait with no commitment,
    // is given up then.
    opened.play.answer("startRound", second.start);
    opened.play.answer("submitPlayerStart", deferred().responder);
    void session.start(BET);
    await settleMany();
    expect(session.inFlight().roundIds).toEqual([second.roundId]);
  });

  it("adopts a round whose bet went before the game's hello into the queue (F1)", async () => {
    const ctx = await beforeHello();
    const { opened, session, engine: first, results } = ctx;
    const told: number[] = [];
    session.onDepth(depth => told.push(depth));
    const second = otherRound();
    const gate = deferred();
    opened.play.answer("startRound", first.start, second.start);
    opened.play.answer("submitPlayerStart", gate.responder);
    opened.play.answer("submitPlayerStart", receiveFor(second));
    // A read shows the newest round: the first until the second is bet.
    const newest: Responder = async request => {
      try {
        return await second.read("won")(request);
      } catch {
        return first.read("waiting")(request);
      }
    };
    for (let read = 0; read < 10; read += 1) {
      opened.play.answer("getSnapshot", newest);
    }
    const one = session.start(BET);
    await settleMany();
    expect(session.inFlight().roundIds).toEqual([first.roundId]);
    // The hello: `rounds` follows the snapshot due, and the depth is fixed.
    ctx.hello();
    expect(session.depth()).toBe(8);
    // The UI is told the depth once, with no read: its Bet control follows.
    expect(told).toEqual([8]);
    expect(session.inFlight().roundIds).toEqual([first.roundId]);
    // A second bet goes beside it; its result waits for the first's.
    const two = session.start(BET);
    await pass(ctx, 1_000);
    expect(results).toEqual([]);
    gate.release(receiveFor(first));
    await pass(ctx, 2_000);
    await Promise.all([one, two]);
    expect(results.map(result => result.round.roundId)).toEqual([
      first.roundId,
      second.roundId,
    ]);
  });

  it("the newest round still takes a commitment that shows after W-84's wait (W-86)", async () => {
    const ctx = await overlapping();
    const { opened, session, engine } = ctx;
    const late = lateCommitment(engine);
    opened.play.answer("startRound", engine.startBare);
    opened.play.answer("submitPlayerStart", receiveFor(engine));
    for (let read = 0; read < 60; read += 1) {
      opened.play.answer("getSnapshot", late.responder);
    }
    const one = session.start(BET);
    await pass(ctx, 35_000);
    expect(session.inFlight().count).toBe(1);
    expect(session.round()?.givenUp).toBeUndefined();
    late.show();
    await session.read();
    await pass(ctx, 1_000);
    await one;
    expect(opened.play.sent("submitPlayerStart")).toHaveLength(1);
  });

  it("after a failed check, gives up every round not signed and still follows the signed one (W-88)", async () => {
    const ctx = await overlapping();
    const { opened, session, engine: first, results } = ctx;
    const second = otherRound();
    const third = createEngine({
      kind: "book",
      roundId: THIRD_ROUND_ID,
      deadlineIn: -1,
    });
    const gate = deferred();
    opened.play.answer("startRound", first.start, second.startBare);
    opened.play.answer("startRound", third.start);
    opened.play.answer("submitPlayerStart", gate.responder);
    // Every read shows the second round, its commitment there from now on.
    for (let read = 0; read < 40; read += 1) {
      opened.play.answer("getSnapshot", second.read("waiting"));
    }
    const one = session.start(BET);
    const two = session.start(BET);
    await settleMany();
    // The third round's commitment fails a check: no bet after it.
    const three = session.start(BET);
    await settleMany();
    expect(ctx.failed).toHaveLength(1);
    expect(await session.start(BET)).toMatchObject({
      kind: "refused",
      reason: "round-failed",
    });
    // The second round's commitment shows to every read: it is never signed.
    await session.read();
    // The first round, signed before, is followed to its result.
    gate.release(receiveFor(first));
    await pass(ctx, 40_000);
    await Promise.all([one, two, three]);
    const starts = opened.play.sent("submitPlayerStart").map(r => r.path);
    expect(starts).toHaveLength(1);
    expect(starts[0]).toContain(first.roundId);
    const byId = new Map(results.map(result => [result.round.roundId, result]));
    expect(byId.get(first.roundId)?.round.result).toBeDefined();
    expect(byId.get(second.roundId)?.round.givenUp).toBe(true);
    expect(session.inFlight().count).toBe(0);
  });

  it("never signs a bet whose answer comes after a failed check, even with its commitment (W-88)", async () => {
    const ctx = await overlapping();
    const { opened, session, engine: second, results } = ctx;
    const failing = createEngine({
      kind: "book",
      roundId: THIRD_ROUND_ID,
      deadlineIn: -1,
    });
    const gate = deferred();
    opened.play.answer("startRound", gate.responder, failing.start);
    opened.play.answer("submitPlayerStart", receiveFor(second));
    for (let read = 0; read < 40; read += 1) {
      opened.play.answer("getSnapshot", second.read("waiting"));
    }
    // The first bet's answer is late; the second's fails a check meanwhile.
    const one = session.start(BET);
    const two = session.start(BET);
    await settleMany();
    expect(ctx.failed).toHaveLength(1);
    // The late answer carries the round's commitment: nothing is signed.
    gate.release(second.start);
    await pass(ctx, 40_000);
    await Promise.all([one, two]);
    expect(opened.play.sent("submitPlayerStart")).toEqual([]);
    const late = results.find(
      result => result.round.roundId === second.roundId,
    );
    expect(late?.round.givenUp).toBe(true);
    expect(session.inFlight().count).toBe(0);
  });
});
