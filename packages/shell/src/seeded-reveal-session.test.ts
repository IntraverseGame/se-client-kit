// The reveal hold through the open session (W-38's `reveal` capability, W-61):
// a mounted game that declared `reveal` holds the result of the round it saw
// play, and the UI's `onReveal` hears the held rounds before the read that
// carries the result reaches it, then an empty list when the game says
// `revealed` (naming the round, or naming none) or the cap passes. A game
// without the capability holds nothing.

import { describe, expect, it } from "vitest";

import { runClock } from "./fixtures/clock-run.ts";
import { createFakeGame, HELLO, mountOf } from "./fixtures/fake-game.ts";
import { GAME } from "./fixtures/play-session.ts";
import { BET, seededSession } from "./fixtures/seeded-session.ts";
import { REVEAL_HOLD_CAP_MS } from "./reveal-hold.ts";

const capable = (capabilities: readonly string[]) => ({
  ...HELLO,
  presentations: ["steps", "playback"],
  ...(capabilities.length === 0 ? {} : { capabilities }),
});

/** A book session with a mounted game, its round started to its result. */
const revealedBook = async (capabilities: readonly string[] = ["reveal"]) => {
  const ctx = await seededSession({ kind: "book" });
  const { opened, session, engine } = ctx;
  opened.play.answer("getSnapshot", engine.idle);
  await session.read();
  const game = createFakeGame({ gameOrigin: GAME, gameOrigins: [GAME] });
  const heard: (readonly string[])[] = [];
  const order: string[] = [];
  const mounted = session.mountGame({
    ...mountOf(game),
    onReveal: held => {
      heard.push(held);
      order.push("reveal");
    },
  });
  expect(mounted.ok).toBe(true);
  game.send(capable(capabilities));
  opened.play.answer("startRound", engine.start);
  opened.play.answer("submitPlayerStart", engine.receive());
  opened.play.answer("getSnapshot", engine.read("won"));
  const answer = session.start(BET).then(read => {
    order.push("read");
    return read;
  });
  await runClock(opened.clock, answer, 50);
  return { ...ctx, game, heard, order };
};

describe("the reveal hold through the session (W-38)", () => {
  it("tells the UI the held round, and its end on the game's revealed", async () => {
    const { game, heard, order, engine } = await revealedBook();
    expect(heard).toEqual([[engine.roundId]]);
    expect(order[0]).toBe("reveal");
    game.send({
      schema: "se.controller/1",
      type: "revealed",
      roundId: engine.roundId,
    });
    expect(heard).toEqual([[engine.roundId], []]);
  });

  it("ends the hold at the cap when the game never says revealed", async () => {
    const { heard, opened, engine } = await revealedBook();
    expect(heard).toEqual([[engine.roundId]]);
    opened.clock.advance(REVEAL_HOLD_CAP_MS);
    expect(heard).toEqual([[engine.roundId], []]);
  });

  it("ends the hold on a revealed that names no round", async () => {
    const { game, heard, engine } = await revealedBook();
    game.send({ schema: "se.controller/1", type: "revealed" });
    expect(heard).toEqual([[engine.roundId], []]);
  });

  it("holds nothing for a game without the capability", async () => {
    const { heard } = await revealedBook([]);
    expect(heard).toEqual([]);
  });
});
