// What the session shows after a read that led to a newer Snapshot of the
// round (W-16): the answer to the one resend of a lost move or cash-out, which
// the read caused, reaches the UI and the game, never the read's older
// Snapshot. A read that led to nothing newer is shown as it is, and a resend
// lost too is the round's `unconfirmed` state, which "check again" only reads.

import { describe, expect, it } from "vitest";

import { runClock } from "./fixtures/clock-run.ts";
import type { FakeGame } from "./fixtures/fake-game.ts";
import { lost } from "./fixtures/fake-play.ts";
import { type Copy, copies } from "./fixtures/game-copies.ts";
import { createEngine } from "./fixtures/seeded-engine.ts";
import { type Playing, playing } from "./fixtures/seeded-play.ts";
import { BET } from "./fixtures/seeded-session.ts";

/** The status and version of the last Snapshot the game was sent. */
const gameCopy = (game: FakeGame): Copy | undefined => copies(game).at(-1);

/** A ready round whose first move was lost. */
const lostMove = async (): Promise<Playing> => {
  const ctx = await playing();
  ctx.opened.play.answer("continueRound", lost);
  await ctx.pick(0, 1);
  expect(ctx.opened.play.sent("continueRound")).toHaveLength(1);
  return ctx;
};

describe("a read that led to a newer Snapshot of the round", () => {
  it("shows the answer to the resend of a lost move, to the UI and to the game", async () => {
    const ctx = await lostMove();
    const { opened, session, game } = ctx;
    expect(gameCopy(game)).toMatchObject({ status: "active" });
    // The read shows the move not applied; the resend's answer is the result.
    opened.play.answer("continueRound", ctx.closed("won", 1));
    const read = await ctx.observe(ctx.at(0));
    expect(opened.play.sent("continueRound")).toHaveLength(2);
    expect(read).toMatchObject({
      kind: "snapshot",
      snapshot: { status: "won", version: 4 },
    });
    expect(gameCopy(game)).toEqual({ status: "won", version: 4 });
    // The round is over: a new round may start.
    const next = createEngine({
      kind: "config",
      roundId: "01927c61-4d5e-7f6a-9b7c-8d9e0f1a2b3d",
    });
    opened.play.answer("startRound", next.start);
    opened.play.answer("submitPlayerStart", next.receive());
    opened.play.answer("getSnapshot", next.read("accepted"));
    await runClock(opened.clock, session.start(BET));
    expect(opened.play.sent("startRound")).toHaveLength(2);
  });

  it("shows the read itself when it is the round's newest", async () => {
    const ctx = await lostMove();
    const { opened, game } = ctx;
    // The resend is lost too: the read is the round's newest Snapshot.
    opened.play.answer("continueRound", lost);
    expect(await ctx.observe(ctx.at(0))).toMatchObject({
      kind: "snapshot",
      snapshot: { status: "active", version: 2 },
    });
    expect(gameCopy(game)).toMatchObject({ status: "active" });
    expect(opened.play.sent("continueRound")).toHaveLength(2);
  });
});

describe("a move not confirmed, through the session (W-16)", () => {
  it("is the round's state once the resend is lost too; check again only reads, and a result clears it", async () => {
    const ctx = await lostMove();
    const { opened, session, game } = ctx;
    expect(session.round()?.unconfirmed).toBeUndefined();
    opened.play.answer("continueRound", lost);
    await ctx.observe(ctx.at(0));
    expect(session.round()).toMatchObject({
      verdict: "ready",
      outOfSync: false,
      unconfirmed: "move",
    });
    // "Check again" reads the round once and sends nothing.
    const reads = opened.play.sent("getSnapshot").length;
    opened.play.answer("getSnapshot", ctx.at(0));
    expect(await session.checkAgain()).toMatchObject({
      kind: "snapshot",
      snapshot: { status: "active" },
    });
    expect(opened.play.sent("getSnapshot")).toHaveLength(reads + 1);
    expect(opened.play.sent("continueRound")).toHaveLength(2);
    expect(session.round()?.unconfirmed).toBe("move");
    // The game stays waiting: it was sent nothing newer.
    expect(gameCopy(game)).toMatchObject({ status: "active" });
    // A read that shows the move applied settles it.
    opened.play.answer("getSnapshot", ctx.closed("won", 1));
    expect(await session.checkAgain()).toMatchObject({
      snapshot: { status: "won" },
    });
    expect(session.round()?.unconfirmed).toBeUndefined();
    expect(gameCopy(game)).toMatchObject({ status: "won" });
    expect(opened.play.sent("continueRound")).toHaveLength(2);
  });
});

/** The round, its first move applied, and its cash-out lost. */
const lostCashOut = async (): Promise<Playing> => {
  const ctx = await playing();
  const { opened, session } = ctx;
  opened.play.answer("continueRound", ctx.at(1));
  await ctx.pick(0, 1);
  expect(session.round()?.cashOutOffered).toBe(true);
  opened.play.answer("cashOutRound", lost);
  await session.cashOut();
  expect(opened.play.sent("cashOutRound")).toHaveLength(1);
  return ctx;
};

describe("a lost cash-out, through the session (W-16)", () => {
  it("shows the answer to its resend, to the UI and to the game", async () => {
    const ctx = await lostCashOut();
    const { opened, session, game } = ctx;
    expect(gameCopy(game)).toMatchObject({ status: "active" });
    opened.play.answer("cashOutRound", ctx.closed("won", 1));
    const read = await ctx.observe(ctx.at(1));
    expect(opened.play.sent("cashOutRound")).toHaveLength(2);
    expect(read).toMatchObject({
      kind: "snapshot",
      snapshot: { status: "won", version: 4 },
    });
    expect(gameCopy(game)).toEqual({ status: "won", version: 4 });
    expect(session.round()?.unconfirmed).toBeUndefined();
  });

  it("is not confirmed once its resend is lost too, and check again sends nothing", async () => {
    const ctx = await lostCashOut();
    const { opened, session, game } = ctx;
    opened.play.answer("cashOutRound", lost);
    await ctx.observe(ctx.at(1));
    expect(session.round()?.unconfirmed).toBe("cash-out");
    opened.play.answer("getSnapshot", ctx.at(1));
    await session.checkAgain();
    expect(opened.play.sent("cashOutRound")).toHaveLength(2);
    expect(session.round()?.unconfirmed).toBe("cash-out");
    expect(gameCopy(game)).toMatchObject({ status: "active", version: 3 });
  });
});
