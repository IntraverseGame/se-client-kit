// The session's one start or cash-out at a time (W-15, W-22, W-24, W-36): a
// second start while one is in flight is refused `busy` and sends nothing, a
// start while the held round is not over is refused `round-exists` and sends
// nothing, and a second cash-out while one is in flight is refused `busy`, so
// one cash-out is signed and sent.

import { describe, expect, it } from "vitest";

import { runClock } from "./fixtures/clock-run.ts";
import { deferred } from "./fixtures/fake-play.ts";
import { type Playing, playing } from "./fixtures/seeded-play.ts";
import { BET, seededSession } from "./fixtures/seeded-session.ts";

const BUSY = { kind: "refused", reason: "busy" } as const;

/** A second start is sent, and the round it makes is the session's. */
const startsAgain = async ({
  opened,
  session,
  engine,
}: Playing): Promise<number> => {
  opened.play.answer("startRound", engine.start);
  opened.play.answer("submitPlayerStart", engine.receive());
  opened.play.answer("getSnapshot", engine.read("accepted"));
  await runClock(opened.clock, session.start(BET));
  return opened.play.sent("startRound").length;
};

describe("one start at a time (W-22, W-36)", () => {
  it("two starts at once send one startRound: the second is refused busy", async () => {
    const ctx = await seededSession({ kind: "config" });
    const { opened, session, engine } = ctx;
    const held = deferred();
    opened.play.answer("startRound", held.responder);
    const first = session.start(BET);
    const second = session.start(BET);
    expect(await second).toEqual(BUSY);
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", engine.read("accepted"));
    held.release(engine.start);
    expect((await runClock(opened.clock, first)).kind).toBe("snapshot");
    expect(opened.play.sent("startRound")).toHaveLength(1);
    expect(session.round()?.roundId).toBe(engine.roundId);
  });

  it("a start while the held round is not over is refused round-exists, and sends nothing", async () => {
    const { opened, session } = await playing();
    const calls = opened.play.all().length;
    expect(await session.start(BET)).toEqual({
      kind: "refused",
      reason: "round-exists",
    });
    expect(opened.play.all()).toHaveLength(calls);
  });

  it("starts again once a read shows the held round over", async () => {
    const ctx = await playing();
    await ctx.observe(ctx.closed("won", 1));
    expect(await startsAgain(ctx)).toBe(2);
  });

  it("starts again once a read shows no round (idle)", async () => {
    const ctx = await playing();
    await ctx.observe(ctx.engine.idle);
    expect(await startsAgain(ctx)).toBe(2);
  });
});

describe("one cash-out at a time (W-24)", () => {
  it("two cash-outs at once sign and send one: the second is refused busy", async () => {
    const ctx = await playing();
    const { opened, session } = ctx;
    opened.play.answer("continueRound", ctx.at(1));
    await ctx.pick(0, 1);
    expect(session.round()?.cashOutOffered).toBe(true);
    const held = deferred();
    opened.play.answer("cashOutRound", held.responder);
    const first = session.cashOut();
    const second = session.cashOut();
    expect(await second).toEqual(BUSY);
    held.release(ctx.closed("won", 1));
    expect((await first).kind).toBe("snapshot");
    expect(opened.play.sent("cashOutRound")).toHaveLength(1);
  });
});
