// W-86: once the board is open from the start's answer, the shell's read runs
// beside the player's move, and an older state can carry a higher `version`.

import { describe, expect, it } from "vitest";

import { mountedConfig, sentCopies } from "./fixtures/answer-open.ts";
import { runClock } from "./fixtures/clock-run.ts";
import { pass } from "./fixtures/early-result.ts";
import { action, type FakeGame } from "./fixtures/fake-game.ts";
import { deferred, lost } from "./fixtures/fake-play.ts";
import { settleMany } from "./fixtures/play-session.ts";
import { BET } from "./fixtures/seeded-session.ts";

const pick = async (game: FakeGame, row = 0): Promise<void> => {
  game.send(action(`p${String(row)}`, row, 1));
  await settleMany();
};

/** The copies of the open board the game was sent. */
const boards = (game: FakeGame) =>
  sentCopies(game).filter(
    copy => "step" in copy && copy.status === "active" && copy.step === 0,
  );

describe("a read from before the move, with a higher version (W-86)", () => {
  it("does not put the board back after the move's answer", async () => {
    const { opened, session, engine, game, read } = await mountedConfig();
    await runClock(opened.clock, session.start(BET));
    opened.play.answer(
      "continueRound",
      engine.read("active", { version: 20, step: 1 }),
      engine.read("active", { version: 30, step: 2 }),
    );
    await pick(game);
    read.release(engine.read("active", { version: 21 }));
    await settleMany();
    expect(sentCopies(game).at(-1)).toMatchObject({ version: 20, step: 1 });
    await pick(game, 1);
    expect(opened.play.sent("continueRound")).toHaveLength(2);
  });

  it("is not taken while the move is being sent, and gives the game no second board", async () => {
    const { opened, session, engine, game, read } = await mountedConfig();
    await runClock(opened.clock, session.start(BET));
    const move = deferred();
    opened.play.answer("continueRound", move.responder);
    await pick(game);
    read.release(engine.read("active", { version: 21 }));
    await settleMany();
    // Nothing tells the game its pending pick was answered.
    expect(boards(game)).toHaveLength(1);
    move.release(engine.read("active", { version: 20, step: 1 }));
    await settleMany();
    expect(sentCopies(game).at(-1)).toMatchObject({ version: 20, step: 1 });
  });

  it("does not reopen a round the move ended", async () => {
    const { opened, session, engine, game, read } = await mountedConfig();
    await runClock(opened.clock, session.start(BET));
    opened.play.answer(
      "continueRound",
      engine.read("won", { version: 20, step: 1 }),
    );
    await pick(game);
    read.release(engine.read("active", { version: 21 }));
    await settleMany();
    expect(sentCopies(game).at(-1)).toMatchObject({ status: "won" });
    expect(session.round()).toMatchObject({ over: true });
  });

  it("gives the game the confirming read's board once, before any move", async () => {
    const ctx = await mountedConfig();
    const { opened, session, engine, game, read } = ctx;
    await runClock(opened.clock, session.start(BET));
    read.release(engine.read("active", { version: 12 }));
    await pass(ctx, 500);
    expect(boards(game)).toHaveLength(1);
  });

  it("gives no second board for a confirming read that lands after a lost move (W-16)", async () => {
    const { opened, session, engine, game, read } = await mountedConfig();
    await runClock(opened.clock, session.start(BET));
    opened.play.answer("continueRound", lost, lost);
    opened.play.answer("getSnapshot", engine.read("active", { version: 30 }));
    await pick(game);
    read.release(engine.read("active", { version: 12 }));
    await session.read();
    await settleMany();
    // Nothing tells the game its pending pick was answered.
    expect(boards(game)).toHaveLength(1);
  });

  it("fails the round on another seedHash in a read it does not take (W-87)", async () => {
    const ctx = await mountedConfig();
    const { opened, session, engine, game, read } = ctx;
    await runClock(opened.clock, session.start(BET));
    opened.play.answer(
      "continueRound",
      engine.read("active", { version: 20, step: 1 }),
    );
    await pick(game);
    read.release(
      engine.read("active", { version: 21, seedHash: `0x${"ab".repeat(32)}` }),
    );
    await settleMany();
    expect(ctx.failed).toMatchObject([
      { failure: { check: "reveal", reason: "seed-hash" } },
    ]);
  });

  it("does not reopen a round cashed out at the same step", async () => {
    const { opened, session, engine, game, read } = await mountedConfig();
    await runClock(opened.clock, session.start(BET));
    read.release(engine.read("active", { version: 12 }));
    await settleMany();
    opened.play.answer(
      "continueRound",
      engine.read("active", { version: 20, step: 1 }),
    );
    await pick(game);
    opened.play.answer(
      "cashOutRound",
      engine.read("won", { version: 30, step: 1 }),
    );
    await session.cashOut();
    opened.play.answer(
      "getSnapshot",
      engine.read("active", { version: 31, step: 1 }),
    );
    await session.read();
    expect(sentCopies(game).at(-1)).toMatchObject({ status: "won" });
    expect(session.round()).toMatchObject({ over: true });
  });
});
