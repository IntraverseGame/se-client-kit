// A changed session (W-53), through the session: a Snapshot of another
// presentation, model, `config.kind`, or `config.model` than the first one the
// session read is not read in, and from then on the session reads, signs,
// starts, and forwards nothing until the page is reloaded. (The guard's own
// rule is session-presentation.test.ts's.)

import { describe, expect, it } from "vitest";

import { bookInput, bookSnapshot } from "./fixtures/book.ts";
import { runClock } from "./fixtures/clock-run.ts";
import { createFakeGame, HELLO, mountOf } from "./fixtures/fake-game.ts";
import { ok } from "./fixtures/fake-play.ts";
import { GAME, problem409, settleMany } from "./fixtures/play-session.ts";
import { playing } from "./fixtures/seeded-play.ts";
import { BET, seededSession } from "./fixtures/seeded-session.ts";
import { validated, vectorInput } from "./fixtures/vectors.ts";

const CHANGED = { kind: "session-changed" };

describe("a changed session (W-53)", () => {
  it("is not read in, and from then on nothing is read, started, or forwarded", async () => {
    const { opened, session, engine } = await seededSession({ kind: "config" });
    const game = createFakeGame({ gameOrigin: GAME, gameOrigins: [GAME] });
    session.mountGame(mountOf(game));
    game.send({ ...HELLO, presentations: ["steps", "playback"] });
    opened.play.answer("getSnapshot", engine.idle);
    await session.read();
    const posted = game.posted.length;
    opened.play.answer("getSnapshot", ok(bookSnapshot("idle")));
    expect(await session.read()).toEqual(CHANGED);
    // Not read in: the game got nothing of it, and nothing more is read.
    expect(game.posted).toHaveLength(posted);
    const reads = opened.play.sent("getSnapshot").length;
    expect(await session.read()).toEqual(CHANGED);
    expect(await session.checkAgain()).toEqual(CHANGED);
    expect(opened.play.sent("getSnapshot")).toHaveLength(reads);
    // Nothing is started or signed.
    expect(await session.start(BET)).toEqual(CHANGED);
    expect(await session.cashOut()).toEqual(CHANGED);
    expect(opened.play.sent("startRound")).toHaveLength(0);
    // The game's bridge is closed: nothing is forwarded or accepted.
    game.send({
      schema: "se.controller/1",
      type: "action",
      id: "p",
      verb: "pick",
      args: { step: 0, option: 0 },
    });
    expect(game.posted).toHaveLength(posted);
    expect(game.listening()).toBe(false);
  });

  it("a start whose answer changes the session holds nothing", async () => {
    const { opened, session, engine } = await seededSession({ kind: "config" });
    opened.play.answer("getSnapshot", engine.idle);
    await session.read();
    opened.play.answer("startRound", ok(bookSnapshot("starting")));
    expect(await runClock(opened.clock, session.start(BET))).toEqual(CHANGED);
    expect(session.round()).toBeUndefined();
  });

  it("a ROUND_ACTIVE answer whose Snapshot changes the session is a changed session", async () => {
    const { opened, session } = await seededSession({ kind: "book" });
    opened.play.answer("getSnapshot", ok(bookSnapshot("idle")));
    await session.read();
    opened.play.answer(
      "startRound",
      problem409({
        ...vectorInput("problem-round-active"),
        snapshot: vectorInput("config-lifecycle-active"),
      }),
    );
    expect(await session.start(BET)).toEqual(CHANGED);
  });

  it("a change of the round and of config.model together is a changed session, not a changed round", async () => {
    const { opened, session, engine } = await seededSession({ kind: "book" });
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", engine.read("accepted"));
    await runClock(opened.clock, session.start(BET));
    expect(session.round()?.verdict).toBe("ready");
    const input = bookInput("won");
    (input["config"] as Record<string, unknown>)["model"] = "bonus";
    opened.play.answer("getSnapshot", ok(validated(input)));
    expect(await session.read()).toEqual(CHANGED);
    // The Snapshot was not read into the round: it is no failed round.
    expect(session.round()?.verdict).toBe("ready");
  });

  it("a read of a book round in a steps session, with no round held, is a changed session", async () => {
    const { opened, session, engine } = await seededSession({ kind: "config" });
    opened.play.answer("getSnapshot", engine.idle);
    await session.read();
    opened.play.answer("getSnapshot", ok(bookSnapshot("won")));
    expect(await session.read()).toEqual(CHANGED);
    expect(session.round()).toBeUndefined();
  });

  it("a config round's move answer that changes the session is not read in", async () => {
    const ctx = await playing();
    const { opened, session, game } = ctx;
    const posted = game.posted.length;
    const changes: string[] = [];
    session.onChange(read => {
      changes.push(read.kind);
    });
    // The move is signed and sent; its answer is a book round's Snapshot.
    opened.play.answer("continueRound", ok(bookSnapshot("won")));
    game.send({
      schema: "se.controller/1",
      type: "action",
      id: "a1",
      verb: "pick",
      args: { step: 0, option: 1 },
    });
    await settleMany();
    expect(opened.play.sent("continueRound")).toHaveLength(1);
    expect(changes).toEqual(["session-changed"]);
    // Not read into the round, and nothing reached the game.
    expect(session.round()?.roundId).toBe(ctx.engine.roundId);
    expect(game.posted).toHaveLength(posted);
    expect(game.listening()).toBe(false);
    // Final: nothing more is read.
    const reads = opened.play.sent("getSnapshot").length;
    expect(await session.read()).toEqual(CHANGED);
    expect(opened.play.sent("getSnapshot")).toHaveLength(reads);
  });
});
