// The open session's use cases: it reads with the play token, starts a round
// with the key's address and the bet and no grant (a round paid from the
// balance, W-31), which its round state gives back, shows a `ROUND_ACTIVE`
// round it does not hold (the game is not given it, W-38), never sends a bet
// twice (W-84), mounts the game with its pick use case, ends on a
// session-ending answer, and prints no secret. Scripted Play API, manual
// clock, fake locks.

import { describe, expect, it } from "vitest";

import { runClock } from "./fixtures/clock-run.ts";
import { createFakeGame, HELLO, mountOf } from "./fixtures/fake-game.ts";
import { lost, ok, problem } from "./fixtures/fake-play.ts";
import {
  CODE,
  GAME,
  open,
  problem409,
  sessionOf,
  settleMany,
  TOKEN,
} from "./fixtures/play-session.ts";
import { playing } from "./fixtures/seeded-play.ts";
import { BET, seededSession } from "./fixtures/seeded-session.ts";
import { snapshot, vectorInput } from "./fixtures/vectors.ts";
import { REDACTED } from "./redaction.ts";

describe("the open session", () => {
  it("reads the Snapshot with the play token, and holds the refresh", async () => {
    const opened = await open();
    const session = sessionOf(opened);
    opened.play.answer("getSnapshot", ok(snapshot("idle")));
    const read = await session.read();
    expect(read).toEqual({ kind: "snapshot", snapshot: snapshot("idle") });
    const [sent] = opened.play.sent("getSnapshot");
    expect(sent?.authorization?.()).toBe(`Bearer ${TOKEN}`);
    expect(opened.clock.dueTimes()).toHaveLength(2);
  });

  it("starts a round with the key's address and the bet, and shows it ready once checked", async () => {
    const ctx = await seededSession({ kind: "config" });
    const { opened, session, engine } = ctx;
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", engine.read("accepted"));
    const read = await runClock(opened.clock, session.start(BET));
    expect(read.kind).toBe("snapshot");
    const [start] = opened.play.sent("startRound");
    expect(start?.body).toMatchObject({
      actionKey: expect.stringMatching(/^0x[0-9a-fA-F]{40}$/u),
      bet: { value: BET.value, unit: BET.unit },
    });
    // No `grantId` without a grant: the field is absent, never `null`.
    expect(start?.body).not.toHaveProperty("grantId");
    expect(session.round()).not.toHaveProperty("grantId");
    expect(session.round()).toMatchObject({
      roundId: engine.roundId,
      bet: { value: BET.value, unit: BET.unit },
      verdict: "ready",
      outOfSync: false,
      cashOutOffered: false,
    });
    // The board is open, but no pick has survived: nothing to cash out.
    expect(await session.cashOut()).toEqual({
      kind: "refused",
      reason: "not_legal",
    });
  });

  it("a ROUND_ACTIVE answer to the start shows the open round, which it does not hold", async () => {
    const { opened, session } = await seededSession({ kind: "config" });
    opened.play.answer(
      "startRound",
      problem409({
        ...vectorInput("problem-round-active"),
        snapshot: vectorInput("config-lifecycle-active"),
      }),
    );
    expect(await session.start(BET)).toMatchObject({
      kind: "problem",
      problem: { code: "ROUND_ACTIVE" },
    });
    expect(session.round()).toBeUndefined();
  });

  it("a session that ended while a bet's answer is unknown sends nothing more, and the start answers ended (W-84)", async () => {
    const { opened, session } = await seededSession({ kind: "config" });
    opened.play.answer("startRound", request => {
      session.end();
      return lost(request);
    });
    const pending = session.start(BET);
    await settleMany();
    opened.clock.advance(500);
    expect(await pending).toEqual({ kind: "session-ended" });
    expect(opened.play.sent("startRound")).toHaveLength(1);
    expect(opened.play.sent("getSnapshot")).toHaveLength(0);
    expect(session.round()).toBeUndefined();
  });

  it("mounts the game for D with its pick, which signs and reports the answer", async () => {
    const ctx = await seededSession({
      kind: "config",
      engine: { steps: [{ index: 0, optionCount: 2, multiplier: 1.94 }] },
    });
    const { opened, session, engine } = ctx;
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", engine.read("accepted"));
    await runClock(opened.clock, session.start(BET));
    opened.play.answer("getSnapshot", engine.read("active"));
    await session.read();
    const game = createFakeGame({ gameOrigin: GAME, gameOrigins: [GAME] });
    expect(session.mountGame(mountOf(game))).toEqual({
      ok: true,
      gameOrigin: GAME,
      gamePath: "/",
      layout: expect.any(Function),
      settings: expect.any(Function),
      sound: expect.any(Function),
      answerSound: expect.any(Function),
    });
    game.send(HELLO);
    expect(game.posted.at(-1)?.message).toMatchObject({ type: "snapshot" });
    const changes: string[] = [];
    session.onChange(read => {
      changes.push(read.kind);
    });
    opened.play.answer("continueRound", engine.read("won"));
    game.send({
      schema: "se.controller/1",
      type: "action",
      id: "a1",
      verb: "pick",
      args: { step: 0, option: 1 },
    });
    await settleMany();
    expect(opened.play.sent("continueRound")).toHaveLength(1);
    expect(changes).toEqual(["snapshot"]);
  });

  it.each(["SESSION_EXPIRED", "SESSION_REVOKED", "UNAUTHENTICATED"])(
    "ends on %s: the key and the token are gone, and nothing more is sent",
    async code => {
      const opened = await open();
      const session = sessionOf(opened);
      let ends = 0;
      session.onEnd(() => {
        ends += 1;
      });
      opened.play.answer("getSnapshot", problem(401, code));
      expect(await session.read()).toEqual({ kind: "session-ended" });
      expect(session.ended()).toBe(true);
      expect(ends).toBe(1);
      const calls = opened.play.all().length;
      expect(await session.start(BET)).toEqual({ kind: "session-ended" });
      expect(await session.read()).toEqual({ kind: "session-ended" });
      expect(opened.play.all()).toHaveLength(calls);
      expect(opened.clock.dueTimes()).toEqual([]);
    },
  );

  it("prints [redacted], and nothing it returns holds the token or the code", async () => {
    const ctx = await playing();
    const { opened, session } = ctx;
    const read = await ctx.observe(ctx.at(0));
    expect(String(session)).toBe(REDACTED);
    expect(JSON.stringify(opened.opening)).toBe(
      `{"kind":"open","session":"${REDACTED}"}`,
    );
    const printed = JSON.stringify([read, session.round()]);
    expect(printed).not.toContain(TOKEN);
    expect(printed).not.toContain(CODE);
  });
});
