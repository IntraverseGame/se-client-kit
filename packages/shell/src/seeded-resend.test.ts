// W-16's one resend of a lost move or cash-out (decided in human review,
// 2026-10-18): an action whose send had an unknown outcome (no response, or a
// 503) is sent again, once, with the same bytes and idempotency key, when a
// later read of the round shows it `active` at the step before the move, the
// move not applied. Never re-signed, never twice, and never once a read shows
// the move applied, the step moved on, or the round no longer `active`. A
// resend lost too is seeded-unconfirmed.test.ts's.

import { ProtocolError } from "@intraverse/se-client-play-client";
import { describe, expect, it } from "vitest";

import {
  deferred,
  lost,
  problem,
  type Responder,
} from "./fixtures/fake-play.ts";
import { settleMany } from "./fixtures/play-session.ts";
import { lostMove, type Playing, playing } from "./fixtures/seeded-play.ts";

const ACCEPTED = { accepted: true };

describe("the read after a lost move (W-16)", () => {
  it("sends the same bytes with the same key once when the move is not applied", async () => {
    const ctx = await lostMove();
    const { opened } = ctx;
    opened.play.answer("continueRound", ctx.at(1));
    const read = await ctx.observe(ctx.at(0));
    const [first, again] = opened.play.sent("continueRound");
    expect(opened.play.sent("continueRound")).toHaveLength(2);
    expect(JSON.stringify(again?.body)).toBe(JSON.stringify(first?.body));
    // The resend's answer shows the move applied: the round goes on.
    expect(read).toMatchObject({ kind: "snapshot", snapshot: { step: 1 } });
    opened.play.answer("continueRound", ctx.at(2));
    expect(await ctx.pick(1, 0)).toEqual(ACCEPTED);
  });

  // W-42: `retryable` decides; a 503 with no problem body carries none.
  it.each<[string, Responder, number]>([
    ["retryable: true (resent)", problem(503, "UNAVAILABLE", true), 2],
    [
      "with no retryable, no problem body (resent)",
      request => {
        throw new ProtocolError(request, 503, "unexpected response");
      },
      2,
    ],
    [
      "retryable: false (final, not resent)",
      problem(503, "UNAVAILABLE", false),
      1,
    ],
  ])("a 503 %s", async (_, answer, sends) => {
    const ctx = await playing();
    ctx.opened.play.answer("continueRound", answer, ctx.at(1));
    await ctx.pick(0, 1);
    await ctx.observe(ctx.at(0));
    expect(ctx.opened.play.sent("continueRound")).toHaveLength(sends);
  });

  // The backend recognises a repeat by its signed action; another action at an
  // accepted sequence, or a wrong sequence or `previous`, is a 409 (a 400
  // stays possible). Either answer to the resend is a refusal (W-19): no
  // further send, and the read decides.
  it.each([
    [409, "STALE_ACTION"],
    [400, "INVALID_ARGUMENT"],
  ] as const)(
    "treats a %i %s to the resend as a refusal, with no further send",
    async (status, code) => {
      const ctx = await lostMove(problem(status, code));
      const { opened, session } = ctx;
      // The read that led to the resend, then the read the refusal asks for.
      opened.play.answer("getSnapshot", ctx.at(0));
      await ctx.observe(ctx.at(0));
      expect(opened.play.sent("continueRound")).toHaveLength(2);
      expect(session.round()?.outOfSync).toBe(true);
      await ctx.observe(ctx.at(0));
      expect(await ctx.pick(0, 2)).toEqual({
        accepted: false,
        reason: "not_active",
      });
      expect(opened.play.sent("continueRound")).toHaveLength(2);
    },
  );

  it("does not resend on a late, older read after a newer one", async () => {
    const ctx = await lostMove();
    // The newer read: the round `resolving` (the move may be being applied).
    await ctx.observe(ctx.resolving(0, { version: 4 }));
    // A late read from before it shows `active` at step 0: it decides nothing.
    await ctx.observe(ctx.at(0, { version: 3 }));
    expect(ctx.opened.play.sent("continueRound")).toHaveLength(1);
  });

  it("does not resend a move held after W-19 (stale)", async () => {
    const ctx = await playing();
    const { opened } = ctx;
    opened.play.answer("continueRound", problem(400, "INVALID_ARGUMENT"));
    opened.play.answer("getSnapshot", lost);
    await ctx.pick(0, 1);
    await ctx.observe(ctx.at(0));
    expect(opened.play.sent("continueRound")).toHaveLength(1);
  });

  it("does not resend after an answer that refused the move", async () => {
    const ctx = await playing();
    ctx.opened.play.answer(
      "continueRound",
      problem(422, "FAILED_PRECONDITION"),
    );
    await ctx.pick(0, 1);
    await ctx.observe(ctx.at(0));
    expect(ctx.opened.play.sent("continueRound")).toHaveLength(1);
  });

  it("does not resend when the read shows the move applied", async () => {
    const ctx = await lostMove();
    const read = await ctx.observe(ctx.at(1));
    expect(ctx.opened.play.sent("continueRound")).toHaveLength(1);
    expect(read).toMatchObject({ snapshot: { step: 1 } });
    expect(ctx.session.round()?.outOfSync).toBe(false);
  });

  it("does not resend when the read shows the step moved on", async () => {
    const ctx = await lostMove();
    await ctx.observe(ctx.at(2));
    expect(ctx.opened.play.sent("continueRound")).toHaveLength(1);
    expect(ctx.session.round()?.outOfSync).toBe(true);
  });

  it.each<[string, (ctx: Playing) => Responder]>([
    ["resolving", ctx => ctx.resolving(0)],
    ["lost", ctx => ctx.closed("lost", 0)],
    ["canceled", ctx => ctx.closed("canceled", 0)],
  ])(
    "does not resend when the read shows the round %s",
    async (status, shown) => {
      const ctx = await lostMove();
      const read = await ctx.observe(shown(ctx));
      expect(ctx.opened.play.sent("continueRound")).toHaveLength(1);
      expect(read).toMatchObject({ snapshot: { status } });
    },
  );

  it("does not resend once the session has ended", async () => {
    const ctx = await lostMove();
    ctx.session.end();
    expect(await ctx.observe(ctx.at(0))).toEqual({ kind: "session-ended" });
    expect(ctx.opened.play.sent("continueRound")).toHaveLength(1);
  });

  it("sends no second resend when the resend fails too, and the move stays pending", async () => {
    const ctx = await lostMove(lost);
    const { opened } = ctx;
    await ctx.observe(ctx.at(0));
    expect(opened.play.sent("continueRound")).toHaveLength(2);
    await ctx.observe(ctx.at(0));
    await ctx.observe(ctx.at(0));
    expect(opened.play.sent("continueRound")).toHaveLength(2);
    // W-16: nothing new at that sequence; the game's next pick waits on it,
    // and the round ends by its expiry rule unless a read shows it applied.
    expect(await ctx.pick(0, 2)).toEqual({ accepted: false, reason: "busy" });
    expect(ctx.sentActions()).toHaveLength(2);
    expect(
      await ctx.observe(ctx.closed("canceled", 0, { closeReason: "expired" })),
    ).toMatchObject({
      snapshot: { status: "canceled" },
    });
    expect(opened.play.sent("continueRound")).toHaveLength(2);
  });

  it("resends once however many reads come, during the resend and after it", async () => {
    const ctx = await lostMove();
    const { opened, session } = ctx;
    const held = deferred();
    opened.play.answer("continueRound", held.responder);
    opened.play.answer("getSnapshot", ctx.at(0));
    const first = session.read();
    await settleMany();
    // Reads while the resend is in flight send nothing more.
    await ctx.observe(ctx.at(0));
    await ctx.observe(ctx.at(0));
    held.release(lost);
    await first;
    await ctx.observe(ctx.at(0));
    await ctx.observe(ctx.at(0));
    expect(opened.play.sent("continueRound")).toHaveLength(2);
  });
});

/**
 * A round whose move at step 0 was applied and whose cash-out went out with
 * `answers`.
 */
const lostCashOut = async (...answers: Responder[]): Promise<Playing> => {
  const ctx = await playing();
  ctx.opened.play.answer("continueRound", ctx.at(1));
  await ctx.pick(0, 1);
  ctx.opened.play.answer("cashOutRound", lost, ...answers);
  expect(await ctx.session.cashOut()).toEqual({ kind: "network" });
  return ctx;
};

describe("the read after a lost cash-out (W-16)", () => {
  it("sends the same bytes with the same key once when the cash-out is not applied", async () => {
    const ctx = await lostCashOut();
    const { opened } = ctx;
    opened.play.answer("cashOutRound", ctx.closed("won", 1));
    const read = await ctx.observe(ctx.at(1));
    const [first, again] = opened.play.sent("cashOutRound");
    expect(opened.play.sent("cashOutRound")).toHaveLength(2);
    expect(JSON.stringify(again?.body)).toBe(JSON.stringify(first?.body));
    expect(read).toMatchObject({ snapshot: { status: "won" } });
  });

  it.each([
    ["applied (the round won)", "won"],
    ["moved on (another step)", "step2"],
    ["not active (resolving)", "resolving"],
    ["not active (canceled)", "canceled"],
  ] as const)(
    "does not resend when the read shows the round %s",
    async (_, shown) => {
      const ctx = await lostCashOut();
      const answers = {
        won: ctx.closed("won", 1),
        step2: ctx.at(2),
        resolving: ctx.resolving(1),
        canceled: ctx.closed("canceled", 1),
      };
      await ctx.observe(answers[shown]);
      expect(ctx.opened.play.sent("cashOutRound")).toHaveLength(1);
    },
  );

  it("resends once however many reads come, the resend failing too", async () => {
    const ctx = await lostCashOut(lost);
    await ctx.observe(ctx.at(1));
    await ctx.observe(ctx.at(1));
    await ctx.observe(ctx.at(1));
    expect(ctx.opened.play.sent("cashOutRound")).toHaveLength(2);
    expect(await ctx.session.cashOut()).toEqual({
      kind: "refused",
      reason: "busy",
    });
  });
});
