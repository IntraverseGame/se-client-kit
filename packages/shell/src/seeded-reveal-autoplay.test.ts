// T-71 (W-61, W-86, W-38's `reveal` capability): a run of autoplay of book
// rounds with a game that declared `reveal`, whose round's result came from
// its start's answer (W-86). The read that carries the result to the game lands
// only after the interval: the next start still waits for the game's reveal of
// that round, which has not begun yet, and goes on its `revealed`.

import { describe, expect, it } from "vitest";

import { POLICY } from "./fixtures/autoplay.ts";
import { createFakeGame, HELLO, mountOf } from "./fixtures/fake-game.ts";
import { deferred } from "./fixtures/fake-play.ts";
import { GAME, settleMany } from "./fixtures/play-session.ts";
import { bookAnswerResult, createEngine } from "./fixtures/seeded-engine.ts";
import {
  BET,
  type SeededSession,
  seededSession,
} from "./fixtures/seeded-session.ts";

const FIRST_ROUND = "01927c61-4d5e-7f6a-9b7c-8d9e0f1a2b3c";
const SECOND_ROUND = "01927c61-4d5e-7f6a-9b7c-8d9e0f1a2b3d";

/** Lets `ms` pass on the session's clock, settling between each step. */
const pass = async ({ opened }: SeededSession, ms: number): Promise<void> => {
  for (let elapsed = 0; elapsed < ms; elapsed += 50) {
    // oxlint-disable-next-line no-await-in-loop -- one step of the clock at a time
    await settleMany();
    opened.clock.advance(50);
  }
  await settleMany();
};

describe("autoplay waits for a reveal not begun yet (T-71, W-61, W-86)", () => {
  it("starts the next round only on the game's revealed, after a late read", async () => {
    const ctx = await seededSession({ kind: "book" });
    const { opened, session } = ctx;
    const game = createFakeGame({ gameOrigin: GAME, gameOrigins: [GAME] });
    session.mountGame(mountOf(game));
    game.send({
      ...HELLO,
      presentations: ["steps", "playback"],
      capabilities: ["reveal"],
    });
    const first = createEngine({
      kind: "book",
      roundId: FIRST_ROUND,
      autoplay: POLICY,
    });
    const second = createEngine({
      kind: "book",
      roundId: SECOND_ROUND,
      autoplay: POLICY,
    });
    opened.play.answer("getSnapshot", first.idle);
    await session.read();
    // The first start's answer carries the result; its read waits.
    opened.play.answer("startRound", first.start);
    opened.play.answer(
      "submitPlayerStart",
      first.receive(1, { extra: bookAnswerResult() }),
    );
    const read = deferred();
    opened.play.answer("getSnapshot", read.responder);
    opened.play.answer("startRound", second.start);
    opened.play.answer("submitPlayerStart", second.receive());
    opened.play.answer("getSnapshot", second.read("won"));
    expect(
      session.autoplay({ count: 2, bet: BET, minIntervalMs: 2500 }),
    ).toEqual({ ok: true });
    await pass(ctx, 4000);
    // The interval passed; the game has not been sent the result yet.
    expect(opened.play.sent("startRound")).toHaveLength(1);
    read.release(first.read("won"));
    await pass(ctx, 1000);
    // The game is revealing it now: still one start.
    expect(opened.play.sent("startRound")).toHaveLength(1);
    game.send({
      schema: "se.controller/1",
      type: "revealed",
      roundId: FIRST_ROUND,
    });
    await pass(ctx, 500);
    expect(opened.play.sent("startRound")).toHaveLength(2);
  });
});
