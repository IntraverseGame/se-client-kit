// A book round through the open session, on the scripted Play API (W-50 to
// W-54): the start sends the bet and the key's address and the signed start,
// and nothing else is signed after it; a pick or a cash-out is refused with no
// request; a book Snapshot at `active`, `resolving`, or `canceled` is
// rejected; the playback copy reaches the game; and a revoked session ends
// it. A changed session (W-53) is seeded-changed.test.ts's.

import type { PlayOperationId } from "@intraverse/se-client-play-client";
import { describe, expect, it } from "vitest";

import { bookInput } from "./fixtures/book.ts";
import { runClock } from "./fixtures/clock-run.ts";
import { createFakeGame, HELLO, mountOf } from "./fixtures/fake-game.ts";
import { ok, problem } from "./fixtures/fake-play.ts";
import { copies } from "./fixtures/game-copies.ts";
import { actionKeyOf, GAME, settleMany } from "./fixtures/play-session.ts";
import { createEngine } from "./fixtures/seeded-engine.ts";
import {
  BET,
  type SeededSession,
  seededSession,
} from "./fixtures/seeded-session.ts";

/** The Play API calls that carry a signed action: never sent for a book round. */
const SIGNED: readonly PlayOperationId[] = ["continueRound", "cashOutRound"];

const BOTH = { ...HELLO, presentations: ["steps", "playback"] };

const signedSent = ({ opened }: SeededSession): number =>
  SIGNED.reduce((count, id) => count + opened.play.sent(id).length, 0);

/** A session at a book `idle`, its round started and read to its result. */
const startedBook = async (): Promise<SeededSession> => {
  const ctx = await seededSession({ kind: "book" });
  const { opened, session, engine } = ctx;
  opened.play.answer("getSnapshot", engine.idle);
  await session.read();
  opened.play.answer("startRound", engine.start);
  opened.play.answer("submitPlayerStart", engine.receive());
  opened.play.answer("getSnapshot", engine.read("won"));
  await runClock(opened.clock, session.start(BET));
  return ctx;
};

describe("a book round's start (W-51)", () => {
  it("sends the bet and the key's address, and signs nothing after the start", async () => {
    const ctx = await startedBook();
    const { opened, session, engine } = ctx;
    const [start] = opened.play.sent("startRound");
    expect(start?.body).toMatchObject({
      idempotencyKey: expect.any(String),
      bet: { value: BET.value, unit: BET.unit },
    });
    expect(actionKeyOf(start)).toBe(engine.bet()?.actionKey);
    expect(session.round()).toMatchObject({
      roundId: engine.roundId,
      bet: { value: BET.value, unit: BET.unit },
      verdict: "ready",
      outOfSync: false,
      cashOutOffered: false,
    });
    await settleMany();
    expect(opened.play.sent("submitPlayerStart")).toHaveLength(1);
    expect(signedSent(ctx)).toBe(0);
  });

  it("refuses a cash-out and a game's pick with no request", async () => {
    const ctx = await startedBook();
    const { session } = ctx;
    expect(await session.cashOut()).toEqual({
      kind: "refused",
      reason: "not_active",
    });
    const game = createFakeGame({ gameOrigin: GAME, gameOrigins: [GAME] });
    expect(session.mountGame(mountOf(game)).ok).toBe(true);
    game.send(BOTH);
    game.send({
      schema: "se.controller/1",
      type: "action",
      id: "p",
      verb: "pick",
      args: { step: 0, option: 0 },
    });
    await settleMany();
    expect(game.posted.map(p => p.message)).toContainEqual({
      schema: "se.controller/1",
      type: "reject",
      id: "p",
      reason: "not_legal",
    });
    expect(signedSent(ctx)).toBe(0);
  });

  it("reads the round to its result, and the next start is allowed", async () => {
    const { opened, session } = await startedBook();
    const second = createEngine({
      kind: "book",
      roundId: "01927c5e-8b3a-7f21-9c4d-000000000002",
    });
    opened.play.answer("getSnapshot", second.idle);
    await session.read();
    opened.play.answer("startRound", second.start);
    opened.play.answer("submitPlayerStart", second.receive());
    opened.play.answer("getSnapshot", second.read("won"));
    expect((await runClock(opened.clock, session.start(BET))).kind).toBe(
      "snapshot",
    );
    expect(opened.play.sent("startRound")).toHaveLength(2);
  });

  it("forwards the playback copy to the game", async () => {
    const ctx = await seededSession({ kind: "book" });
    const { opened, session, engine } = ctx;
    const game = createFakeGame({ gameOrigin: GAME, gameOrigins: [GAME] });
    session.mountGame(mountOf(game));
    game.send(BOTH);
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", engine.read("won"));
    await runClock(opened.clock, session.start(BET));
    expect(copies(game).map(copy => copy.status)).toEqual(["won"]);
    expect(
      game.posted.map(p => p.message as Record<string, unknown>).at(-1),
    ).toMatchObject({
      type: "snapshot",
      snapshot: { presentation: "playback", status: "won" },
    });
  });
});

describe("a book Snapshot at active, resolving, or canceled (W-54)", () => {
  it.each(["active", "resolving", "canceled"])(
    "is rejected at %s",
    async status => {
      const { opened, session } = await startedBook();
      opened.play.answer(
        "getSnapshot",
        ok({ ...bookInput("starting"), version: 3, status }),
      );
      expect(await session.read()).toEqual({ kind: "rejected" });
      expect(session.round()?.verdict).toBe("ready");
    },
  );
});

describe("a revoked session during a book round (W-42, W-44)", () => {
  // The Play API answers 401 `SESSION_REVOKED` to the start and to the read of
  // a session the operator's wallet refuses; even marked retryable, it ends
  // the session, and nothing more is sent.
  it("ends on a start answered SESSION_REVOKED, and sends nothing more", async () => {
    const { opened, session, engine } = await seededSession({ kind: "book" });
    opened.play.answer("getSnapshot", engine.idle);
    await session.read();
    opened.play.answer("startRound", problem(401, "SESSION_REVOKED", true));
    expect(await session.start(BET)).toEqual({ kind: "session-ended" });
    expect(session.ended()).toBe(true);
    expect(opened.play.sent("startRound")).toHaveLength(1);
    const calls = opened.play.all().length;
    expect(await session.read()).toEqual({ kind: "session-ended" });
    expect(opened.play.all()).toHaveLength(calls);
    expect(opened.clock.dueTimes()).toEqual([]);
  });

  it("ends on the round's read answered SESSION_REVOKED", async () => {
    const ctx = await startedBook();
    const { opened, session } = ctx;
    opened.play.answer("getSnapshot", problem(401, "SESSION_REVOKED", true));
    expect(await session.read()).toEqual({ kind: "session-ended" });
    const calls = opened.play.all().length;
    expect(await session.start(BET)).toEqual({ kind: "session-ended" });
    expect(opened.play.all()).toHaveLength(calls);
    expect(signedSent(ctx)).toBe(0);
    expect(opened.clock.dueTimes()).toEqual([]);
  });
});
