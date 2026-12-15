// W-100, ADR-018: when the `rounds` message goes in a session. It goes once,
// as soon as both the game's `hello` declared `overlap` and the session has its
// first validated Snapshot (W-53), whether or not a `snapshot` message goes to
// the game for it: W-38's hold may withhold one. With no Snapshot at the
// `hello`, it follows the first read's `snapshot` message when there is one.
// A round adopted when the `hello` fixes the depth is given after `rounds`.

import { describe, expect, it } from "vitest";

import { pass } from "./fixtures/early-result.ts";
import {
  createFakeGame,
  type FakeGame,
  HELLO,
  mountOf,
} from "./fixtures/fake-game.ts";
import { deferred, ok } from "./fixtures/fake-play.ts";
import { beforeHello, copies, roundsMessages } from "./fixtures/overlap.ts";
import { BET, seededSession } from "./fixtures/seeded-session.ts";
import { snapshot } from "./fixtures/vectors.ts";

/** A session with a game mounted whose `hello` came before any read. */
const helloFirst = async (kind: "book" | "config") => {
  const ctx = await seededSession({ kind });
  const game = createFakeGame();
  ctx.session.mountGame(mountOf(game));
  game.send({
    ...HELLO,
    presentations: [kind === "book" ? "playback" : "steps"],
    capabilities: ["overlap"],
  });
  return { ...ctx, game };
};

const typesOf = (game: FakeGame): string[] =>
  game.posted.map(({ message }) => (message as { type: string }).type);

/** Each message's type, and a `snapshot`'s status. */
const sequenceOf = (game: FakeGame): string[] =>
  game.posted.map(({ message }) => {
    const { type, snapshot: copy } = message as {
      type: string;
      snapshot?: { status: string };
    };
    return copy === undefined ? type : `${type}:${copy.status}`;
  });

describe("when `rounds` goes (W-100, ADR-018)", () => {
  it("with no Snapshot at the hello, goes with the session's first validated one, after its `snapshot`", async () => {
    const { opened, session, engine, game } = await helloFirst("book");
    expect(roundsMessages(game)).toEqual([]);
    opened.play.answer("getSnapshot", engine.idle);
    await session.read();
    expect(typesOf(game)).toEqual(["snapshot", "rounds"]);
    expect(roundsMessages(game)).toEqual([
      { schema: "se.controller/1", type: "rounds", depth: 8 },
    ]);
  });

  it("goes with the first validated Snapshot even when W-38 withholds it from the game", async () => {
    const { opened, session, game } = await helloFirst("config");
    // An `active` round the session does not hold: W-38 holds it back.
    opened.play.answer("getSnapshot", ok(snapshot("active")));
    expect(await session.read()).toMatchObject({ kind: "snapshot" });
    expect(copies(game)).toEqual([]);
    expect(roundsMessages(game)).toEqual([
      { schema: "se.controller/1", type: "rounds", depth: 1 },
    ]);
  });

  it("at the hello: the snapshot due, layout, settings, rounds, then the adopted round's copy", async () => {
    const ctx = await beforeHello();
    const { opened, session, engine, game } = ctx;
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", deferred().responder);
    for (let read = 0; read < 10; read += 1) {
      opened.play.answer("getSnapshot", engine.read("waiting"));
    }
    void session.start(BET);
    await pass(ctx, 1_000);
    expect(game.posted).toEqual([]);
    game.send({
      ...HELLO,
      presentations: ["playback"],
      capabilities: ["inset", "turbo", "overlap"],
    });
    expect(sequenceOf(game)).toEqual([
      "snapshot:idle",
      "layout",
      "settings",
      "rounds",
      "snapshot:starting",
    ]);
  });
});
