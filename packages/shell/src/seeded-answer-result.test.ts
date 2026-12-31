// W-55, W-86, a book round of a one-round game: the game is given the answer's
// result, in each order the answer, the shell's read after it, and the player's
// next bet can arrive. The read never takes it back.

import { describe, expect, it } from "vitest";

import { BOOK_HELLO, mountedBook, sentCopies } from "./fixtures/answer-open.ts";
import { runClock } from "./fixtures/clock-run.ts";
import {
  heldAfterCommitment,
  lateCommitment,
  pass,
} from "./fixtures/early-result.ts";
import { createFakeGame, mountOf } from "./fixtures/fake-game.ts";
import { deferred, lost } from "./fixtures/fake-play.ts";
import { GAME, settleMany } from "./fixtures/play-session.ts";
import { bookAnswerResult, createEngine } from "./fixtures/seeded-engine.ts";
import { BET, seededSession } from "./fixtures/seeded-session.ts";

describe("a book round's result to a one-round game (W-55, W-86)", () => {
  it("gives the result with the read held, and never `starting` after it", async () => {
    const ctx = await mountedBook();
    const { opened, session, engine, game, read } = ctx;
    await runClock(opened.clock, session.start(BET));
    const given = sentCopies(game).at(-1);
    expect(given).toMatchObject({
      status: "won",
      config: { draw: bookAnswerResult()["draw"] },
    });
    // A read behind the answer: the game is still given the result.
    opened.play.answer("getSnapshot", engine.read("won", { version: 9 }));
    read.release(engine.read("waiting", { version: 5 }));
    await pass(ctx, 1_000);
    expect(sentCopies(game).map(copy => copy.status)).not.toContain("starting");
    // The confirming read adds nothing: the round, its status, and its step
    // were given. A book game without `overlap` would play it again.
    expect(sentCopies(game).map(copy => copy.status)).toEqual(["idle", "won"]);
    expect(session.round()?.result).toBeUndefined();
  });

  it("gives a game mounted again the result, not `starting`", async () => {
    const { opened, session } = await mountedBook();
    await runClock(opened.clock, session.start(BET));
    const game = createFakeGame({ gameOrigin: GAME, gameOrigins: [GAME] });
    session.mountGame(mountOf(game));
    game.send(BOOK_HELLO);
    expect(sentCopies(game).map(copy => copy.status)).toEqual(["won"]);
  });

  it("plays the next bet's result while the first round's read is still out", async () => {
    const { opened, session, game, read, engine } = await mountedBook();
    await runClock(opened.clock, session.start(BET));
    const second = createEngine({
      kind: "book",
      roundId: "01927c5e-8b3a-7f21-9c4d-000000000002",
    });
    opened.play.answer("startRound", second.start);
    opened.play.answer(
      "submitPlayerStart",
      second.receive(1, { extra: bookAnswerResult() }),
    );
    opened.play.answer("getSnapshot", deferred().responder);
    await runClock(opened.clock, session.start(BET));
    read.release(engine.read("won"));
    await settleMany();
    expect(sentCopies(game).at(-1)).toMatchObject({
      status: "won",
      roundId: second.roundId,
    });
  });

  it("gives the result from the resend's answer after a lost one", async () => {
    const { opened, session, game } = await mountedBook(engine => [
      lost,
      engine.receive(1, { extra: bookAnswerResult() }),
    ]);
    await runClock(opened.clock, session.start(BET));
    expect(sentCopies(game).at(-1)).toMatchObject({ status: "won" });
  });

  it("shows nothing of a round answered after the session ended", async () => {
    const answer = deferred();
    const ctx = await mountedBook(() => [answer.responder]);
    const { opened, session, engine, game } = ctx;
    const call = session.start(BET);
    await settleMany();
    session.end();
    const given = sentCopies(game).length;
    answer.release(engine.receive(1, { extra: bookAnswerResult() }));
    expect(await runClock(opened.clock, call)).toEqual({
      kind: "session-ended",
    });
    expect(sentCopies(game)).toHaveLength(given);
  });

  it("gives a result that came late (W-84) to the game with the read", async () => {
    const ctx = await seededSession({ kind: "book" });
    const { opened, session, engine } = ctx;
    opened.play.answer("getSnapshot", engine.idle);
    await session.read();
    const game = createFakeGame({ gameOrigin: GAME, gameOrigins: [GAME] });
    session.mountGame(mountOf(game));
    game.send(BOOK_HELLO);
    const late = lateCommitment(engine);
    const reads = heldAfterCommitment(late);
    opened.play.answer("startRound", engine.startBare);
    opened.play.answer(
      "submitPlayerStart",
      engine.receive(1, { extra: bookAnswerResult() }),
    );
    opened.play.answer(
      "getSnapshot",
      reads.responder,
      reads.responder,
      ...Array.from({ length: 9 }, () => engine.read("won")),
    );
    await runClock(opened.clock, session.start(BET), 500);
    late.show();
    await session.read();
    await pass(ctx, 2_000);
    expect(sentCopies(game).at(-1)).toMatchObject({ status: "won" });
  });

  // A game may drop a copy at a `version` it has had: the result is not given
  // at its `starting` copy's, and the read's carries it.
  it("gives a game given `starting` the result at a higher version only", async () => {
    const answer = deferred();
    const { opened, session, engine, game, read } = await mountedBook(() => [
      answer.responder,
    ]);
    const call = session.start(BET);
    await settleMany();
    read.release(engine.read("waiting"));
    await session.read();
    const later = deferred();
    opened.play.answer("getSnapshot", later.responder);
    answer.release(engine.receive(1, { extra: bookAnswerResult() }));
    await runClock(opened.clock, call);
    expect(sentCopies(game).at(-1)).toMatchObject({ status: "starting" });
    later.release(engine.read("won"));
    await settleMany();
    expect(sentCopies(game).map(copy => copy.status)).toEqual([
      "idle",
      "starting",
      "won",
    ]);
  });

  // No result from the answer for a `reveal` game: its bar and next bet wait
  // for the read, as the game does (W-101).
  it("gives a game that declared `reveal` the result by the read only", async () => {
    const { opened, session, engine, read } = await mountedBook();
    const game = createFakeGame({ gameOrigin: GAME, gameOrigins: [GAME] });
    session.mountGame(mountOf(game));
    game.send({ ...BOOK_HELLO, capabilities: ["reveal"] });
    await runClock(opened.clock, session.start(BET));
    expect(sentCopies(game).map(copy => copy.status)).not.toContain("won");
    read.release(engine.read("won"));
    await settleMany();
    expect(sentCopies(game).at(-1)).toMatchObject({ status: "won" });
  });

  it("answers the start after a commitment read that failed and then worked", async () => {
    const ctx = await seededSession({ kind: "book" });
    const { opened, session, engine } = ctx;
    opened.play.answer("getSnapshot", engine.idle);
    await session.read();
    opened.play.answer("startRound", engine.startBare);
    opened.play.answer(
      "getSnapshot",
      lost,
      engine.read("waiting"),
      engine.read("won"),
    );
    opened.play.answer(
      "submitPlayerStart",
      engine.receive(1, { extra: bookAnswerResult() }),
    );
    expect(await runClock(opened.clock, session.start(BET))).toMatchObject({
      kind: "snapshot",
    });
  });
});
