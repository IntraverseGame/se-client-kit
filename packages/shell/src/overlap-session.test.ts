// W-100 (RFC-011, ADR-018): overlapping book rounds. A book session whose game
// declared `overlap` is told the depth (`rounds`, 8); bets go in parallel up to
// it, each round with its own commitment check, signed start, receipt, and
// result; a ninth bet, and a free bet with a round in flight, are refused with
// nothing sent; `ROUND_ACTIVE` replaces nothing and changes no depth; results
// reach the UI and the game in bet order, never dropped for a lower `version`;
// a run of autoplay refuses to begin with a round in flight; every round in
// flight keeps its evidence (giving a round up: overlap-give-up.test.ts). A
// game without the capability plays as today.

import { describe, expect, it } from "vitest";

import { createEvidenceStore } from "./evidence-store.ts";
import { REQUEST } from "./fixtures/autoplay.ts";
import { runClock } from "./fixtures/clock-run.ts";
import { edited } from "./fixtures/early-result.ts";
import { deferred } from "./fixtures/fake-play.ts";
import {
  beforeHello,
  copies,
  otherRound,
  overlapping,
  receiveFor,
  roundsMessages,
  wonVersions,
} from "./fixtures/overlap.ts";
import { problem409, settleMany } from "./fixtures/play-session.ts";
import { BET, recordingStorage } from "./fixtures/seeded-session.ts";
import { vectorInput } from "./fixtures/vectors.ts";

/** Holds every later Snapshot read (W-86's background read), unanswered. */
const holdReads = (ctx: Awaited<ReturnType<typeof overlapping>>): void => {
  for (let index = 0; index < 4; index += 1) {
    ctx.opened.play.answer("getSnapshot", deferred().responder);
  }
};

describe("the `rounds` message and the depth (W-100, ADR-018)", () => {
  it("tells a book game that declared `overlap` the depth 8, once, after its `hello`", async () => {
    const { session, game } = await overlapping();
    expect(roundsMessages(game)).toEqual([
      { schema: "se.controller/1", type: "rounds", depth: 8 },
    ]);
    expect(session.depth()).toBe(8);
    // The `snapshot` due at the `hello` went first.
    const types = game.posted.map(
      ({ message }) => (message as { type: string }).type,
    );
    expect(types.at(-1)).toBe("rounds");
  });

  it("a game without the capability gets no `rounds`, and the depth stays 1", async () => {
    const { session, game } = await overlapping([]);
    expect(roundsMessages(game)).toEqual([]);
    expect(session.depth()).toBe(1);
  });

  it("a config session's game that declared `overlap` is told the depth 1", async () => {
    const { session, game } = await overlapping(["overlap"], {
      kind: "config",
    });
    expect(roundsMessages(game)).toEqual([
      { schema: "se.controller/1", type: "rounds", depth: 1 },
    ]);
    expect(session.depth()).toBe(1);
  });

  it("an evidence store without `setOpenRounds` keeps overlap off: the depth 1 (F8, fail safe)", async () => {
    const { setOpenRounds: _many, ...store } =
      createEvidenceStore(recordingStorage());
    const { session, game } = await overlapping(["overlap"], { store });
    expect(roundsMessages(game)).toEqual([
      { schema: "se.controller/1", type: "rounds", depth: 1 },
    ]);
    expect(session.depth()).toBe(1);
  });

  it("a UI depth listener that throws never stops the `rounds` message", async () => {
    const { session, game, hello } = await beforeHello();
    const told: number[] = [];
    session.onDepth(() => {
      throw new Error("a fault of the UI");
    });
    session.onDepth(depth => told.push(depth));
    hello();
    expect(roundsMessages(game)).toEqual([
      { schema: "se.controller/1", type: "rounds", depth: 8 },
    ]);
    expect(told).toEqual([8]);
  });
});

describe("bets in parallel (W-100, RFC-011 sections B and D)", () => {
  it("two bets each get their own commitment check, signed start, receipt, and result", async () => {
    const ctx = await overlapping();
    const { opened, session, engine: first, store, results } = ctx;
    const second = otherRound();
    opened.play.answer("startRound", first.start, second.start);
    const receive = receiveFor(first, second);
    opened.play.answer("submitPlayerStart", receive, receive);
    holdReads(ctx);
    const answers = Promise.all([session.start(BET), session.start(BET)]);
    // Both bets left at once: neither waited for the other's answer.
    expect(session.inFlight().count).toBe(2);
    await runClock(opened.clock, answers);
    expect(opened.play.sent("startRound")).toHaveLength(2);
    const starts = opened.play.sent("submitPlayerStart").map(r => r.path);
    expect(starts.filter(path => path.includes(first.roundId))).toHaveLength(1);
    expect(starts.filter(path => path.includes(second.roundId))).toHaveLength(
      1,
    );
    expect(results.map(result => result.round.roundId)).toEqual([
      first.roundId,
      second.roundId,
    ]);
    expect(results.map(result => result.round.result?.status)).toEqual([
      "won",
      "won",
    ]);
    expect(store.get(first.roundId)?.receipt).toBeDefined();
    expect(store.get(second.roundId)?.receipt).toBeDefined();
    expect(session.inFlight()).toEqual({ count: 0, roundIds: [] });
    expect(session.round()?.roundId).toBe(second.roundId);
    expect(ctx.failed).toEqual([]);
  });

  it("a ninth bet is refused `round-exists`, with nothing sent", async () => {
    const { opened, session } = await overlapping();
    for (let bet = 0; bet < 8; bet += 1) {
      opened.play.answer("startRound", deferred().responder);
      void session.start(BET);
    }
    await settleMany();
    expect(session.inFlight().count).toBe(8);
    expect(await session.start(BET)).toEqual({
      kind: "refused",
      reason: "round-exists",
    });
    expect(opened.play.sent("startRound")).toHaveLength(8);
  });

  it("a free bet with a round in flight is refused `round-exists`, with nothing sent", async () => {
    const { opened, session } = await overlapping();
    opened.play.answer("startRound", deferred().responder);
    void session.start(BET);
    await settleMany();
    expect(await session.start(BET, "grant-1")).toEqual({
      kind: "refused",
      reason: "round-exists",
    });
    expect(opened.play.sent("startRound")).toHaveLength(1);
  });

  it("a game without `overlap` keeps one start at a time, as today", async () => {
    const { opened, session } = await overlapping([]);
    opened.play.answer("startRound", deferred().responder);
    void session.start(BET);
    await settleMany();
    expect(await session.start(BET)).toEqual({
      kind: "refused",
      reason: "busy",
    });
    expect(opened.play.sent("startRound")).toHaveLength(1);
    expect(session.inFlight()).toEqual({ count: 0, roundIds: [] });
  });
});

describe("`ROUND_ACTIVE` with overlap (W-100, RFC-011 section E)", () => {
  it("replaces nothing and changes no depth; the next bet may go", async () => {
    const ctx = await overlapping();
    const { opened, session, engine: first } = ctx;
    opened.play.answer("startRound", first.start);
    opened.play.answer("submitPlayerStart", deferred().responder);
    void session.start(BET);
    await settleMany();
    const before = copies(ctx.game);
    // Every slot is taken: the engine embeds the session's oldest open round.
    opened.play.answer(
      "startRound",
      problem409({
        ...vectorInput("problem-round-active"),
        snapshot: first.snapshot("waiting"),
      }),
    );
    expect(await session.start(BET)).toMatchObject({
      kind: "problem",
      problem: { code: "ROUND_ACTIVE" },
    });
    expect(session.round()?.roundId).toBe(first.roundId);
    expect(session.depth()).toBe(8);
    expect(session.inFlight().count).toBe(1);
    expect(copies(ctx.game)).toEqual(before);
    opened.play.answer("startRound", deferred().responder);
    void session.start(BET);
    await settleMany();
    expect(opened.play.sent("startRound")).toHaveLength(3);
  });
});

describe("results in bet order (W-100, RFC-011 sections F and G)", () => {
  it("answers out of order reach the UI and the game in bet order", async () => {
    const ctx = await overlapping();
    const { opened, session, engine: first, game, results } = ctx;
    const second = otherRound();
    const held = deferred();
    opened.play.answer("startRound", held.responder, second.start);
    const receive = receiveFor(first, second);
    opened.play.answer("submitPlayerStart", receive, receive);
    holdReads(ctx);
    const one = session.start(BET);
    const two = runClock(opened.clock, session.start(BET));
    await two;
    // The second round has its result; it waits for the first.
    expect(results).toEqual([]);
    expect(session.round()?.result).toBeUndefined();
    expect(copies(game).some(([id]) => id === second.roundId)).toBe(false);
    held.release(first.start);
    await runClock(opened.clock, one);
    expect(results.map(result => result.round.roundId)).toEqual([
      first.roundId,
      second.roundId,
    ]);
    // The game is given the first round's copies, then the second's, and no
    // earlier copy of a round after its result.
    const given = copies(game).map(([id]) => id);
    const lastOfFirst = given.lastIndexOf(first.roundId);
    expect(given.indexOf(second.roundId)).toBeGreaterThan(lastOfFirst);
    expect(copies(game)).toContainEqual([first.roundId, "won"]);
    expect(copies(game)).toContainEqual([second.roundId, "won"]);
    expect(copies(game).at(-1)).toEqual([second.roundId, "won"]);
    expect(session.round()?.result?.status).toBe("won");
  });

  it("a result is never dropped for its round's lower `version`", async () => {
    const ctx = await overlapping();
    const { opened, session, engine: first, game } = ctx;
    const second = otherRound();
    // The earlier bet's round carries the higher `version` (bets in parallel).
    const higher = edited(first.start, body => {
      body["version"] = 90;
    });
    opened.play.answer("startRound", higher, second.start);
    const receive = receiveFor(first, second);
    opened.play.answer("submitPlayerStart", receive, receive);
    holdReads(ctx);
    await runClock(
      opened.clock,
      Promise.all([session.start(BET), session.start(BET)]),
    );
    const versions = wonVersions(game);
    expect(versions.get(first.roundId)).toBe(90);
    expect(versions.get(second.roundId)).toBeLessThan(90);
  });
});

describe("autoplay and the evidence with rounds in flight (W-100)", () => {
  it("a run of autoplay refuses to begin with a round in flight", async () => {
    const { opened, session } = await overlapping();
    opened.play.answer("startRound", deferred().responder);
    void session.start(BET);
    await settleMany();
    expect(session.autoplay(REQUEST)).toEqual({ ok: false, refusal: "busy" });
  });

  it("the evidence of every round in flight survives eviction", async () => {
    const store = createEvidenceStore(recordingStorage(), { maxRounds: 2 });
    const ctx = await overlapping(["overlap"], { store });
    const { opened, session, engine: first } = ctx;
    const second = otherRound();
    // Both bets are answered with no commitment yet: both stay in flight.
    opened.play.answer("startRound", first.startBare, second.startBare);
    void session.start(BET);
    void session.start(BET);
    await settleMany();
    expect(session.inFlight().roundIds).toEqual([
      first.roundId,
      second.roundId,
    ]);
    // A third bet needs room, and neither round in flight may leave.
    expect(await session.start(BET)).toEqual({
      kind: "refused",
      reason: "evidence-full",
    });
    expect(store.list()).toEqual([first.roundId, second.roundId]);
  });
});
