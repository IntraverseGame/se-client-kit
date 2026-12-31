// W-38's hold, applied by the session at its hand-offs to the game's bridge
// (T-26). A config round's `active` Snapshot is given only when its round is
// the session's current round with the verdict `ready` and not out of sync,
// evaluated after the round observed it; every other Snapshot is given as
// before. The rounds the shell does not hold, the mount, and the `hello` use
// the same rule; a book round is unaffected. The rule itself is
// game-hold.test.ts's.

import { describe, expect, it } from "vitest";

import { runClock } from "./fixtures/clock-run.ts";
import {
  createFakeGame,
  type FakeGame,
  HELLO,
  mountOf,
} from "./fixtures/fake-game.ts";
import { ok, problem } from "./fixtures/fake-play.ts";
import { activeCopies, copies } from "./fixtures/game-copies.ts";
import { GAME, problem409 } from "./fixtures/play-session.ts";
import { playing } from "./fixtures/seeded-play.ts";
import {
  BET,
  type SeededOptions,
  type SeededSession,
  seededSession,
} from "./fixtures/seeded-session.ts";
import { OTHER_ROUND_ID, validated, vectorInput } from "./fixtures/vectors.ts";

type Mounted = SeededSession & { readonly game: FakeGame };

/** The vendored `active` round of a config game, as a Snapshot a read shows. */
const openRound = (
  changes: Readonly<Record<string, unknown>> = {},
): ReturnType<typeof validated> =>
  validated({ ...vectorInput("config-lifecycle-active"), ...changes });

/** A session with the game mounted and its `hello` answered, no round yet. */
const mounted = async (options: SeededOptions = {}): Promise<Mounted> => {
  const ctx = await seededSession({ kind: "config", ...options });
  const game = createFakeGame({ gameOrigin: GAME, gameOrigins: [GAME] });
  expect(ctx.session.mountGame(mountOf(game)).ok).toBe(true);
  game.send(HELLO);
  return { ...ctx, game };
};

/** A start of `ctx`'s round, answered with its receipt. */
const start = async (ctx: Mounted): Promise<void> => {
  const { opened, session, engine } = ctx;
  opened.play.answer("startRound", engine.start);
  opened.play.answer(
    "submitPlayerStart",
    engine.receive(1, {
      extra: { seedHash: null },
    }),
  );
  opened.play.answer("getSnapshot", engine.read("accepted"));
  await runClock(opened.clock, session.start(BET));
};

describe("W-38's hold, applied by the session (T-26)", () => {
  it("gives a ready round's active Snapshot to the game", async () => {
    const ctx = await mounted();
    await start(ctx);
    expect(ctx.session.round()?.verdict).toBe("ready");
    ctx.opened.play.answer("getSnapshot", ctx.engine.read("active"));
    await ctx.session.read();
    expect(activeCopies(ctx.game)).toEqual([{ status: "active", version: 2 }]);
  });

  it("keeps the game's idle view until the new steps round has an open board", async () => {
    const ctx = await mounted();
    ctx.opened.play.answer("getSnapshot", ctx.engine.idle);
    await ctx.session.read();
    await start(ctx);
    expect(copies(ctx.game).map(copy => copy.status)).toEqual(["idle"]);
  });
});

describe("the ordering: the verdict is evaluated after the round observed the Snapshot", () => {
  it("the Snapshot that carries the receipt makes the round ready, and is given", async () => {
    const ctx = await mounted();
    const { opened, session, engine } = ctx;
    opened.play.answer("startRound", engine.start);
    opened.play.answer(
      "submitPlayerStart",
      engine.receive(1, {
        extra: { seedHash: null },
      }),
    );
    opened.play.answer("getSnapshot", engine.read("active"));
    await runClock(opened.clock, session.start(BET));
    expect(session.round()?.verdict).toBe("ready");
    expect(activeCopies(ctx.game)).toEqual([{ status: "active", version: 2 }]);
  });

  it("an active Snapshot of a round whose check failed stays held, and its result is given", async () => {
    const ctx = await mounted();
    const { opened, session, engine } = ctx;
    opened.play.answer("startRound", engine.start);
    // The engine answers the start with "second start" (3): the receipt check fails.
    opened.play.answer("submitPlayerStart", engine.receive(3));
    opened.play.answer("getSnapshot", engine.read("active"));
    await runClock(opened.clock, session.start(BET));
    expect(session.round()).toMatchObject({
      verdict: "failed",
      seededFailure: { check: "receipt" },
    });
    expect(activeCopies(ctx.game)).toEqual([]);
    opened.play.answer("getSnapshot", engine.read("active", { version: 3 }));
    await session.read();
    expect(activeCopies(ctx.game)).toEqual([]);
    // Its Snapshots that are not active are given as usual.
    opened.play.answer("getSnapshot", engine.read("resolving", { version: 4 }));
    await session.read();
    expect(copies(ctx.game).at(-1)).toMatchObject({ status: "resolving" });
  });

  it("overlapping reads give only the round's latest, never a lower version", async () => {
    const ctx = await mounted();
    const { opened, session, engine } = ctx;
    await start(ctx);
    opened.play.answer(
      "getSnapshot",
      engine.read("active", { version: 3 }),
      engine.read("active", { version: 4 }),
    );
    await Promise.all([session.read(), session.read()]);
    const given = activeCopies(ctx.game).map(copy => copy.version);
    expect(given.at(-1)).toBe(4);
    expect(given).toEqual(given.toSorted((a, b) => Number(a) - Number(b)));
  });
});

describe("the transition out of ready", () => {
  it("out of sync: nothing is sent, no later active Snapshot is given, and its result still is", async () => {
    const ctx = await playing();
    const { opened, session, game } = ctx;
    // The move is refused 409 `STALE_ACTION`: signing holds (W-19).
    opened.play.answer("continueRound", problem(409, "STALE_ACTION"));
    // The read it asks for shows the move not applied: the round is out of sync.
    opened.play.answer("getSnapshot", ctx.at(0, { version: 3 }));
    await ctx.pick(0, 1);
    expect(session.round()?.outOfSync).toBe(true);
    const before = activeCopies(game);
    await ctx.observe(ctx.at(0, { version: 4 }));
    expect(activeCopies(game)).toEqual(before);
    // Its Snapshots that are not active are given as usual.
    await ctx.observe(ctx.closed("won", 0, { version: 5 }));
    expect(copies(game).at(-1)).toMatchObject({ status: "won", version: 5 });
  });
});

describe("a round the shell does not hold is never given as active (T-26)", () => {
  it("a ROUND_ACTIVE resume (W-42)", async () => {
    const ctx = await mounted();
    const { opened, session } = ctx;
    opened.play.answer(
      "startRound",
      problem409({
        ...vectorInput("problem-round-active"),
        snapshot: vectorInput("config-lifecycle-active"),
      }),
    );
    expect((await session.start(BET)).kind).toBe("problem");
    expect(session.round()).toBeUndefined();
    expect(activeCopies(ctx.game)).toEqual([]);
  });

  it("a round an earlier page left open (W-11), read with no round held", async () => {
    const ctx = await mounted();
    const { opened, session } = ctx;
    opened.play.answer("getSnapshot", ok(openRound()));
    expect(await session.read()).toMatchObject({
      kind: "snapshot",
      snapshot: { status: "active" },
    });
    expect(activeCopies(ctx.game)).toEqual([]);
  });

  it("an active Snapshot of another round than the one the session holds", async () => {
    const ctx = await playing();
    const before = activeCopies(ctx.game);
    await ctx.observe(ok(openRound({ roundId: OTHER_ROUND_ID, version: 9 })));
    expect(activeCopies(ctx.game)).toEqual(before);
  });
});

describe("the mount and the hello (T-26)", () => {
  it("at mount, the latest Snapshot is given when the verdict is ready then", async () => {
    const ctx = await playing();
    const late = createFakeGame({ gameOrigin: GAME, gameOrigins: [GAME] });
    expect(ctx.session.mountGame(mountOf(late)).ok).toBe(true);
    late.send(HELLO);
    expect(activeCopies(late)).toEqual([{ status: "active", version: 2 }]);
  });

  it("at mount, a round an earlier page left open is held", async () => {
    const ctx = await seededSession({ kind: "config" });
    const { opened, session } = ctx;
    opened.play.answer("getSnapshot", ok(openRound()));
    await session.read();
    const game = createFakeGame({ gameOrigin: GAME, gameOrigins: [GAME] });
    expect(session.mountGame(mountOf(game)).ok).toBe(true);
    game.send(HELLO);
    expect(copies(game)).toEqual([]);
  });

  it("the hello is answered with the last copy given, never a held one", async () => {
    const ctx = await seededSession({ kind: "config" });
    const { opened, session, engine } = ctx;
    const game = createFakeGame({ gameOrigin: GAME, gameOrigins: [GAME] });
    expect(session.mountGame(mountOf(game)).ok).toBe(true);
    opened.play.answer("getSnapshot", engine.idle);
    await session.read();
    // A round whose receipt check failed: its active Snapshot is held.
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive(3));
    opened.play.answer("getSnapshot", engine.read("active"));
    await runClock(opened.clock, session.start(BET));
    game.send(HELLO);
    expect(copies(game).map(copy => copy.status)).toEqual(["idle"]);
  });
});

describe("a book round is unaffected (T-26)", () => {
  it("its Snapshots reach the game as before", async () => {
    const ctx = await seededSession({ kind: "book" });
    const { opened, session, engine } = ctx;
    const game = createFakeGame({ gameOrigin: GAME, gameOrigins: [GAME] });
    expect(session.mountGame(mountOf(game)).ok).toBe(true);
    game.send({ ...HELLO, presentations: ["steps", "playback"] });
    opened.play.answer("getSnapshot", engine.idle);
    await session.read();
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", engine.read("won"));
    await runClock(opened.clock, session.start(BET));
    expect(copies(game).map(copy => copy.status)).toEqual(["idle", "won"]);
  });
});
