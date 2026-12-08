// W-29 in the shell (human decision, 2026-10-28, #146): a Snapshot of the round
// whose `version` is lower than the round's latest is stale and ignored before
// the round's tracking and its transcript state see it, so it neither moves the
// round back nor reopens an ended round (`round-exists`) nor reaches the game's
// copy at the mount. An equal `version` is still read, and the W-16 resend
// keeps its own rule (seeded-resend.test.ts).

import { describe, expect, it } from "vitest";

import { runClock } from "./fixtures/clock-run.ts";
import { createFakeGame, HELLO, mountOf } from "./fixtures/fake-game.ts";
import { GAME } from "./fixtures/play-session.ts";
import { createEngine } from "./fixtures/seeded-engine.ts";
import { type Playing, playing } from "./fixtures/seeded-play.ts";
import { BET } from "./fixtures/seeded-session.ts";

const ACCEPTED = { accepted: true };

/** The round read to its result, then read stale. */
const afterStaleRead = async (): Promise<Playing> => {
  const ctx = await playing();
  await ctx.observe(ctx.closed("won", 1));
  await ctx.observe(ctx.at(0));
  return ctx;
};

describe("a stale read of a config round (W-29)", () => {
  it("a stale starting read without a commitment, once the round is ready, fails nothing", async () => {
    const ctx = await playing();
    await ctx.observe(ctx.engine.read("bare", { version: 1 }));
    expect(ctx.session.round()).toMatchObject({
      verdict: "ready",
      outOfSync: false,
    });
    expect(ctx.sentActions()).toEqual([]);
    expect(ctx.failed).toEqual([]);
  });

  it("a stale active read at an earlier step moves nothing back: the next move is still legal and signed in order", async () => {
    const ctx = await playing();
    const { opened, session } = ctx;
    opened.play.answer("continueRound", ctx.at(1));
    expect(await ctx.pick(0, 0)).toEqual(ACCEPTED);
    // The round's `active` read at step 0, from before the move: stale.
    await ctx.observe(ctx.at(0));
    expect(session.round()?.outOfSync).toBe(false);
    opened.play.answer("continueRound", ctx.at(2));
    expect(await ctx.pick(1, 1)).toEqual(ACCEPTED);
    expect(ctx.sentActions()).toHaveLength(2);
  });

  it("a stale active read after the round closed leaves it over, and nothing unconfirmed", async () => {
    const ctx = await playing();
    await ctx.observe(ctx.closed("won", 1));
    const read = await ctx.observe(ctx.at(0));
    expect(read).toMatchObject({ snapshot: { status: "won" } });
    expect(ctx.session.round()?.unconfirmed).toBeUndefined();
  });

  it("an equal version is still read", async () => {
    const ctx = await playing();
    // The step moved on with no move signed: read in, the round is out of sync.
    await ctx.observe(ctx.at(1, { version: 2 }));
    expect(ctx.session.round()?.outOfSync).toBe(true);
  });

  it("a move answered by a stale read hands the UI that read to drop, and the round keeps its latest", async () => {
    const ctx = await playing();
    const { opened, session, game } = ctx;
    const posted = game.posted.length;
    const answers: unknown[] = [];
    session.onChange(read => {
      answers.push(read);
    });
    const stale = ctx.resolving(0, { version: 1 });
    opened.play.answer("continueRound", stale);
    await ctx.pick(0, 1);
    // The UI gets the stale answer, which it drops and reads again (W-35).
    expect(answers).toEqual([
      {
        kind: "snapshot",
        snapshot: expect.objectContaining({ status: "resolving", version: 1 }),
      },
    ]);
    // The round did not read it in, and the game was not sent it.
    expect(session.round()?.verdict).toBe("ready");
    expect(game.posted).toHaveLength(posted);
    // The read that follows is taken.
    expect(await ctx.observe(ctx.closed("won", 0))).toMatchObject({
      kind: "snapshot",
      snapshot: { status: "won" },
    });
  });

  it("names only an action's own stale answer: one left by an earlier read is not it", async () => {
    const ctx = await playing();
    const { opened, session } = ctx;
    await ctx.observe(ctx.resolving(0, { version: 1 }));
    const answers: unknown[] = [];
    session.onChange(read => {
      answers.push(read);
    });
    opened.play.answer("continueRound", ctx.at(1));
    await ctx.pick(0, 1);
    expect(answers).toEqual([
      {
        kind: "snapshot",
        snapshot: expect.objectContaining({ status: "active", version: 3 }),
      },
    ]);
  });
});

describe("a stale read of the round the session holds (W-29)", () => {
  it("keeps an ended round ended: the next start is sent, not refused round-exists", async () => {
    const { opened, session } = await afterStaleRead();
    const next = createEngine({
      kind: "config",
      roundId: "01927c61-4d5e-7f6a-9b7c-8d9e0f1a2b3d",
    });
    opened.play.answer("startRound", next.start);
    opened.play.answer("submitPlayerStart", next.receive());
    opened.play.answer("getSnapshot", next.read("accepted"));
    expect((await runClock(opened.clock, session.start(BET))).kind).toBe(
      "snapshot",
    );
    expect(opened.play.sent("startRound")).toHaveLength(2);
  });

  it("the game's copy at the mount is the round's latest, not the stale read", async () => {
    const { session } = await afterStaleRead();
    const game = createFakeGame({ gameOrigin: GAME, gameOrigins: [GAME] });
    session.mountGame(mountOf(game));
    game.send(HELLO);
    expect(game.posted.at(-1)?.message).toMatchObject({
      type: "snapshot",
      snapshot: { status: "won", version: 4 },
    });
  });
});
