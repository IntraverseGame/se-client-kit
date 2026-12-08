// `RoundState.pending` (W-16, W-19, W-41): read only and derived, the round
// signer's pending move or cash-out while its phase is `open` or `adopted`, and
// absent otherwise. It is a word, never a signature, key, or bytes. A refused
// move resynchronizes from the Snapshot (W-19): it holds signing, reads, and
// continues from the next sequence when the read shows it applied.

import { describe, expect, it } from "vitest";

import {
  deferred,
  lost,
  problem,
  type Responder,
} from "./fixtures/fake-play.ts";
import { settleMany } from "./fixtures/play-session.ts";
import { type Playing, playing } from "./fixtures/seeded-play.ts";

const ACCEPTED = { accepted: true };
const NOT_ACTIVE = { accepted: false, reason: "not_active" };

/** The round's first move, answered with `answer`. */
const moved = async (answer: (ctx: Playing) => Responder): Promise<Playing> => {
  const ctx = await playing();
  ctx.opened.play.answer("continueRound", answer(ctx));
  await ctx.pick(0, 1);
  expect(ctx.opened.play.sent("continueRound")).toHaveLength(1);
  return ctx;
};

describe("RoundState.pending", () => {
  it("is absent before any action", async () => {
    const { session } = await playing();
    expect(session.round()).not.toHaveProperty("pending");
  });

  it("is move from the signature, before the send's answer, and absent once a Snapshot shows it applied", async () => {
    const ctx = await playing();
    const { opened, session } = ctx;
    const held = deferred();
    opened.play.answer("continueRound", held.responder);
    const picking = ctx.pick(0, 1);
    await settleMany();
    expect(opened.play.sent("continueRound")).toHaveLength(1);
    expect(session.round()?.pending).toBe("move");
    held.release(ctx.at(1));
    await picking;
    await settleMany();
    // Applied: the signer is still `open`, with nothing pending.
    expect(session.round()).toMatchObject({ verdict: "ready" });
    expect(session.round()).not.toHaveProperty("pending");
  });

  it("is cash-out while the cash-out is in flight, and absent once the result shows it", async () => {
    const ctx = await moved(c => c.at(1));
    const { opened, session } = ctx;
    const held = deferred();
    opened.play.answer("cashOutRound", held.responder);
    const cashing = session.cashOut();
    await settleMany();
    expect(session.round()?.pending).toBe("cash-out");
    held.release(ctx.closed("won", 1));
    await cashing;
    expect(session.round()).not.toHaveProperty("pending");
  });

  it("stays set while a lost move waits for a read, and beside unconfirmed after the lost resend", async () => {
    const { session, opened, observe, at } = await moved(() => lost);
    expect(session.round()?.pending).toBe("move");
    expect(session.round()).not.toHaveProperty("unconfirmed");
    opened.play.answer("continueRound", lost);
    await observe(at(0));
    expect(session.round()).toMatchObject({
      unconfirmed: "move",
      pending: "move",
    });
  });

  it.each([
    ["400 INVALID_ARGUMENT", problem(400, "INVALID_ARGUMENT")],
    ["409 STALE_ACTION", problem(409, "STALE_ACTION")],
  ])(
    "is absent once a %s holds signing, and after a read shows the move applied (adopted)",
    async (_, answer) => {
      const ctx = await moved(() => answer);
      const { session } = ctx;
      expect(session.round()).not.toHaveProperty("pending");
      expect(session.round()?.outOfSync).toBe(false);
      await ctx.observe(ctx.at(1));
      expect(session.round()?.outOfSync).toBe(false);
      expect(session.round()).not.toHaveProperty("pending");
    },
  );

  it("is absent once a 409 holds signing and a read shows the move not applied (out of sync)", async () => {
    const ctx = await moved(() => problem(409, "STALE_ACTION"));
    await ctx.observe(ctx.at(0));
    expect(ctx.session.round()?.outOfSync).toBe(true);
    expect(ctx.session.round()).not.toHaveProperty("pending");
  });

  it("is absent once the round is closed", async () => {
    const ctx = await moved(() => lost);
    await ctx.observe(ctx.closed("won", 1));
    expect(ctx.session.round()).not.toHaveProperty("pending");
  });

  it("is absent once the session has ended, with the move still pending", async () => {
    const { session } = await moved(() => lost);
    expect(session.round()?.pending).toBe("move");
    session.end();
    expect(session.round()?.pending).toBeUndefined();
  });

  it("is a word, never a signature, key, or bytes", async () => {
    const { session } = await moved(() => lost);
    const state = session.round();
    expect(state?.pending).toBe("move");
    expect(JSON.stringify(state)).not.toMatch(/0x[0-9a-f]{16,}/iu);
  });
});

describe.each([
  [400, "INVALID_ARGUMENT"],
  [409, "STALE_ACTION"],
])("a %i %s to a move (W-19)", (status, code) => {
  it("holds, reads the Snapshot, and continues from the next sequence when it shows the action applied", async () => {
    const ctx = await playing();
    const { opened } = ctx;
    opened.play.answer("continueRound", problem(status, code));
    opened.play.answer("getSnapshot", ctx.at(1));
    expect(await ctx.pick(0, 1)).toEqual(ACCEPTED);
    // The answer was the refusal, so the game is shown the round by a read.
    await ctx.observe(ctx.at(1));
    opened.play.answer("continueRound", ctx.at(2));
    expect(await ctx.pick(1, 0)).toEqual(ACCEPTED);
    expect(opened.play.sent("continueRound")).toHaveLength(2);
  });

  it("holds again after an adopted read, when the next move is refused too", async () => {
    const ctx = await playing();
    const { opened } = ctx;
    opened.play.answer("continueRound", problem(status, code));
    opened.play.answer("getSnapshot", ctx.at(1));
    await ctx.pick(0, 1);
    await ctx.observe(ctx.at(1));
    opened.play.answer("continueRound", problem(status, code));
    opened.play.answer("getSnapshot", lost);
    expect(await ctx.pick(1, 0)).toEqual(ACCEPTED);
    // Held: the second move's read was lost, so nothing more is signed.
    expect(await ctx.pick(1, 1)).toEqual(NOT_ACTIVE);
    expect(opened.play.sent("continueRound")).toHaveLength(2);
  });

  it("shows the out-of-sync state, and signs nothing more, when the Snapshot does not show it", async () => {
    const ctx = await playing();
    const { opened, session } = ctx;
    opened.play.answer("continueRound", problem(status, code));
    opened.play.answer("getSnapshot", ctx.at(0));
    await ctx.pick(0, 1);
    expect(session.round()?.outOfSync).toBe(true);
    expect(await ctx.pick(0, 2)).toEqual(NOT_ACTIVE);
    expect(ctx.sentActions()).toHaveLength(1);
  });

  it("stays held when the Snapshot cannot be read, until a read shows it", async () => {
    const ctx = await playing();
    const { opened, session } = ctx;
    opened.play.answer("continueRound", problem(status, code));
    opened.play.answer("getSnapshot", lost);
    await ctx.pick(0, 1);
    expect(await ctx.pick(0, 1)).toEqual(NOT_ACTIVE);
    await ctx.observe(ctx.at(1));
    expect(session.round()?.outOfSync).toBe(false);
    expect(opened.play.sent("continueRound")).toHaveLength(1);
    opened.play.answer("continueRound", ctx.at(2));
    expect(await ctx.pick(1, 0)).toEqual(ACCEPTED);
  });
});
