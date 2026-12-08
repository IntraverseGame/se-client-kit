// Session-level behaviour of the player-seed flow: a free bet's `grantId`
// (W-22, W-74) and the one-presentation guard (W-53).

import { describe, expect, it } from "vitest";

import { bookSnapshot } from "./fixtures/book.ts";
import { runClock } from "./fixtures/clock-run.ts";
import { flush, createFakeLockManager } from "./fixtures/fake-locks.ts";
import { lost, ok } from "./fixtures/fake-play.ts";
import { settleMany } from "./fixtures/play-session.ts";
import { playing } from "./fixtures/seeded-play.ts";
import { BET, seededSession } from "./fixtures/seeded-session.ts";
import { snapshot } from "./fixtures/vectors.ts";

describe("a free bet (W-22, W-74)", () => {
  it("carries the grantId in the start, and in the round's state", async () => {
    const ctx = await seededSession({ kind: "book" });
    const { opened, session, engine } = ctx;
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", engine.read("won"));
    await runClock(opened.clock, session.start(BET, "grant-1"));
    const [request] = opened.play.sent("startRound");
    expect(request?.body).toMatchObject({ grantId: "grant-1" });
    expect(session.round()?.grantId).toBe("grant-1");
  });

  it("carries the grantId in a bet whose answer is lost, which is polled, never sent again (W-36, W-84)", async () => {
    const { opened, session, engine } = await seededSession({ kind: "book" });
    opened.play.answer("startRound", lost);
    opened.play.answer("getSnapshot", engine.idle);
    const pending = session.start(BET, "grant-1");
    await settleMany();
    opened.clock.advance(500);
    expect(await pending).toEqual({ kind: "network" });
    const sent = opened.play.sent("startRound");
    expect(sent).toHaveLength(1);
    expect(sent[0]?.body).toMatchObject({ grantId: "grant-1" });
  });

  it("records the grant of a book round beside its bet", async () => {
    const ctx = await seededSession({ kind: "book" });
    const { opened, session, engine } = ctx;
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", engine.read("won"));
    await runClock(opened.clock, session.start(BET, "grant-1"));
    expect(session.round()).toMatchObject({ bet: BET, grantId: "grant-1" });
  });

  it.each(["", "   "])(
    "refuses a blank grant id %j with nothing sent",
    async id => {
      const { opened, session } = await seededSession({ kind: "book" });
      expect(await session.start(BET, id)).toEqual({
        kind: "refused",
        reason: "invalid-input",
      });
      expect(opened.play.sent("startRound")).toHaveLength(0);
      expect(session.round()).toBeUndefined();
    },
  );

  it("sends none on a bet paid from the balance", async () => {
    const ctx = await seededSession({ kind: "book" });
    const { opened, session, engine } = ctx;
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", engine.read("won"));
    await runClock(opened.clock, session.start(BET));
    const [request] = opened.play.sent("startRound");
    expect(request?.body).not.toHaveProperty("grantId");
    expect(session.round()?.grantId).toBeUndefined();
  });
});

describe("a bet that is not an AmountRequest (W-22)", () => {
  it("is refused before anything is sent", async () => {
    const { opened, session } = await seededSession({ kind: "book" });
    expect(await session.start({ value: "1.5", unit: "EUR" })).toEqual({
      kind: "refused",
      reason: "invalid-input",
    });
    expect(opened.play.all().map(request => request.path)).not.toContain(
      "/rounds:start",
    );
    expect(session.round()).toBeUndefined();
  });
});

describe("two tabs of one session (W-14)", () => {
  it("signs nothing more once the lock is lost", async () => {
    const locks = createFakeLockManager();
    const ctx = await playing({ session: { locks } });
    const { opened } = ctx;
    opened.play.answer("continueRound", ctx.at(1));
    expect(await ctx.pick(0, 1)).toEqual({ accepted: true });
    for (const name of locks.requested()) locks.steal(name);
    await flush();
    expect(await ctx.pick(1, 1)).toEqual({
      accepted: false,
      reason: "not_active",
    });
    expect(ctx.sentActions()).toHaveLength(1);
  });
});

describe("the one-presentation guard (W-53)", () => {
  it("answers session-changed to a Snapshot of another presentation, and to every use after it", async () => {
    const ctx = await seededSession({ kind: "book" });
    const { opened, session } = ctx;
    opened.play.answer("getSnapshot", ok(snapshot("idle")));
    expect(await session.read()).toMatchObject({ kind: "snapshot" });
    opened.play.answer(
      "getSnapshot",
      ok({ ...bookSnapshot("idle"), version: 99 }),
    );
    expect(await session.read()).toEqual({ kind: "session-changed" });
    expect(await session.start(BET)).toEqual({ kind: "session-changed" });
    expect(opened.play.sent("startRound")).toHaveLength(0);
  });
});
