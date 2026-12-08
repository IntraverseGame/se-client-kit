// The "move not confirmed" state (W-16; decided in human review, 2026-10-19):
// a move or a cash-out whose one resend was lost too, while the round is still
// `active` and the action neither applied nor refused. Only a lost resend gives
// it, never a first lost send, a resend in flight, a resend refused (a 400 or a
// 409, W-19), or a resend answered with a 503 marked `retryable: false`; any
// read that settles the round clears it, and a read that does not sends nothing
// more.

import { describe, expect, it } from "vitest";

import { deferred, lost, problem } from "./fixtures/fake-play.ts";
import { settleMany } from "./fixtures/play-session.ts";
import { lostMove, type Playing, playing } from "./fixtures/seeded-play.ts";

/** As `lostMove`, with the move's one resend lost too. */
const unconfirmedMove = async (): Promise<Playing> => {
  const ctx = await lostMove(lost);
  await ctx.observe(ctx.at(0));
  expect(ctx.opened.play.sent("continueRound")).toHaveLength(2);
  return ctx;
};

describe("a move not confirmed (W-16)", () => {
  it("is set once the move's one resend is lost too", async () => {
    const ctx = await unconfirmedMove();
    expect(ctx.session.round()?.unconfirmed).toBe("move");
    // A read that shows the move still not applied sends nothing and keeps it.
    await ctx.observe(ctx.at(0));
    expect(ctx.opened.play.sent("continueRound")).toHaveLength(2);
    expect(ctx.session.round()?.unconfirmed).toBe("move");
  });

  it("is not set after a first lost send, before any read", async () => {
    const ctx = await lostMove();
    expect(ctx.session.round()?.unconfirmed).toBeUndefined();
  });

  it("is not set while the resend is in flight", async () => {
    const ctx = await lostMove();
    const { opened, session } = ctx;
    const held = deferred();
    opened.play.answer("continueRound", held.responder);
    opened.play.answer("getSnapshot", ctx.at(0));
    const reading = session.read();
    await settleMany();
    // The resend is out and unanswered.
    expect(opened.play.sent("continueRound")).toHaveLength(2);
    expect(session.round()?.unconfirmed).toBeUndefined();
    held.release(lost);
    await reading;
    expect(session.round()?.unconfirmed).toBe("move");
  });

  it("is not set when the resend is answered", async () => {
    const ctx = await lostMove();
    ctx.opened.play.answer("continueRound", ctx.at(1));
    await ctx.observe(ctx.at(0));
    expect(ctx.session.round()?.unconfirmed).toBeUndefined();
  });

  it("is not set when the resend is answered with a 503 marked retryable: false", async () => {
    const ctx = await lostMove(problem(503, "UNAVAILABLE", false));
    await ctx.observe(ctx.at(0));
    expect(ctx.opened.play.sent("continueRound")).toHaveLength(2);
    expect(ctx.session.round()?.unconfirmed).toBeUndefined();
  });

  // W-19: a refusal of the resend is an answer, not a lost send.
  it.each([
    [400, "INVALID_ARGUMENT"],
    [409, "STALE_ACTION"],
  ] as const)(
    "is not set when the resend is refused with a %i %s",
    async (status, code) => {
      const ctx = await lostMove(problem(status, code));
      ctx.opened.play.answer("getSnapshot", ctx.at(0));
      await ctx.observe(ctx.at(0));
      expect(ctx.opened.play.sent("continueRound")).toHaveLength(2);
      expect(ctx.session.round()?.unconfirmed).toBeUndefined();
      await ctx.observe(ctx.at(0));
      expect(ctx.session.round()?.unconfirmed).toBeUndefined();
      expect(ctx.opened.play.sent("continueRound")).toHaveLength(2);
    },
  );

  it.each(["applied", "moved on", "resolving", "lost", "expired"] as const)(
    "clears on a read that shows the move %s",
    async shown => {
      const ctx = await unconfirmedMove();
      const answers = {
        applied: ctx.at(1),
        "moved on": ctx.at(2),
        resolving: ctx.resolving(0),
        lost: ctx.closed("lost", 0),
        expired: ctx.closed("canceled", 0, { closeReason: "expired" }),
      };
      await ctx.observe(answers[shown]);
      expect(ctx.session.round()?.unconfirmed).toBeUndefined();
      expect(ctx.opened.play.sent("continueRound")).toHaveLength(2);
    },
  );

  it("clears once the session has ended", async () => {
    const ctx = await unconfirmedMove();
    ctx.session.end();
    expect(ctx.session.round()?.unconfirmed).toBeUndefined();
  });
});

describe("a cash-out not confirmed (W-16)", () => {
  it("is set once the cash-out's one resend is lost too, and clears on its result", async () => {
    const ctx = await playing();
    const { opened, session } = ctx;
    opened.play.answer("continueRound", ctx.at(1));
    await ctx.pick(0, 1);
    opened.play.answer("cashOutRound", lost, lost);
    expect(await session.cashOut()).toEqual({ kind: "network" });
    expect(session.round()?.unconfirmed).toBeUndefined();
    await ctx.observe(ctx.at(1));
    expect(opened.play.sent("cashOutRound")).toHaveLength(2);
    expect(session.round()?.unconfirmed).toBe("cash-out");
    await ctx.observe(ctx.closed("won", 1));
    expect(session.round()?.unconfirmed).toBeUndefined();
    expect(opened.play.sent("cashOutRound")).toHaveLength(2);
  });
});
