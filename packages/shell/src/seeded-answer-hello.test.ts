// W-86: a game whose `hello` arrives after the start's answer and before the
// shell's read. It has not said what it declared, so it is given the round as
// read: `starting` for a book round, never the answer's result.

import { describe, expect, it } from "vitest";

import { BOOK_HELLO, sentCopies } from "./fixtures/answer-open.ts";
import { runClock } from "./fixtures/clock-run.ts";
import { pass } from "./fixtures/early-result.ts";
import { createFakeGame, HELLO, mountOf } from "./fixtures/fake-game.ts";
import { deferred } from "./fixtures/fake-play.ts";
import { GAME } from "./fixtures/play-session.ts";
import { bookAnswerResult } from "./fixtures/seeded-engine.ts";
import { BET, seededSession } from "./fixtures/seeded-session.ts";

const lateHello = async (kind: "book" | "config") => {
  const ctx = await seededSession({ kind });
  const { opened, session, engine } = ctx;
  opened.play.answer("getSnapshot", engine.idle);
  await session.read();
  const game = createFakeGame({ gameOrigin: GAME, gameOrigins: [GAME] });
  session.mountGame(mountOf(game));
  opened.play.answer("startRound", engine.start);
  opened.play.answer(
    "submitPlayerStart",
    engine.receive(
      1,
      kind === "book" ? { extra: bookAnswerResult() } : undefined,
    ),
  );
  const read = deferred();
  opened.play.answer("getSnapshot", read.responder);
  await runClock(opened.clock, session.start(BET));
  return { ...ctx, game, read };
};

// An empty list is not a `hello`: none is no `capabilities` at all.
const helloWith = (
  capabilities: readonly ("reveal" | "overlap")[] | undefined,
): unknown => ({
  ...BOOK_HELLO,
  ...(capabilities && { capabilities }),
});

describe("a `hello` after the start's answer, before the read (W-86)", () => {
  it.each([
    ["`reveal`", ["reveal"]],
    ["neither `reveal` nor `overlap`", undefined],
    ["`overlap`", ["overlap"]],
  ] as const)(
    "gives a book game with %s `starting`, then the read's result",
    async (_, capabilities) => {
      const ctx = await lateHello("book");
      const { engine, game, read } = ctx;
      game.send(helloWith(capabilities));
      expect(sentCopies(game).map(copy => copy.status)).toEqual(["starting"]);
      read.release(engine.read("won"));
      await pass(ctx, 500);
      expect(sentCopies(game).map(copy => copy.status)).toEqual([
        "starting",
        "won",
      ]);
    },
  );

  it("gives a steps game the open board", async () => {
    const { game } = await lateHello("config");
    game.send(HELLO);
    expect(sentCopies(game).map(copy => copy.status)).toEqual(["active"]);
  });
});
