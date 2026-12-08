// A player-seed round after its receipt (W-86, W-87, W-88; T-65, T-66): the
// book result and the refresh that follows it, the config round's transcript
// root and its signed-action chain, the reveal check at the end, and the
// failed-round state for a wrong `s`.

import {
  configTranscriptRoot,
  hashRoundSecret,
  type Hex,
} from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import { runClock } from "./fixtures/clock-run.ts";
import { createFakeGame, HELLO, mountOf } from "./fixtures/fake-game.ts";
import { GAME, settleMany } from "./fixtures/play-session.ts";
import { BET, seededSession } from "./fixtures/seeded-session.ts";

/** The canonical typed-data bytes of a move, as text and as hex. */
const encodedAs = (typedData: string): string => {
  const text = atob(typedData);
  const hex = [...text]
    .map(c => (c.codePointAt(0) as number).toString(16).padStart(2, "0"))
    .join("");
  return `${text.toLowerCase()} ${hex}`;
};

describe("a book round (W-86, W-87)", () => {
  it("shows the round ready from its receipt, and the result once the Snapshot is read", async () => {
    const ctx = await seededSession({ kind: "book" });
    const { opened, session, engine } = ctx;
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", engine.read("won"));
    const read = await runClock(ctx.opened.clock, session.start(BET));
    // The start's answer is the refreshed Snapshot: the result.
    expect(read).toMatchObject({
      kind: "snapshot",
      snapshot: { status: "won" },
    });
    expect(session.round()).toMatchObject({
      verdict: "ready",
      seeded: { kind: "book", stage: "started", revealChecked: true },
    });
    expect(opened.play.sent("getSnapshot")).toHaveLength(1);
  });

  it("checks `H(s)` against the commitment at the end, and keeps `s` with the evidence", async () => {
    const ctx = await seededSession({ kind: "book" });
    const { opened, session, engine, store } = ctx;
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", engine.read("won"));
    await runClock(ctx.opened.clock, session.start(BET));
    expect(hashRoundSecret(engine.secret)).toBe(
      engine.commitment()?.secretHash,
    );
    expect(store.get(engine.roundId)?.secret).toBe(engine.secret);
  });

  it("puts a wrong `s` in the failed-round state, reported once", async () => {
    const ctx = await seededSession({ kind: "book" });
    const { opened, session, engine, failed } = ctx;
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer(
      "getSnapshot",
      engine.read("won", { secret: `0x${"55".repeat(32)}` }),
    );
    await runClock(ctx.opened.clock, session.start(BET));
    expect(session.round()).toMatchObject({
      verdict: "failed",
      failure: "player-seed",
      seededFailure: { check: "reveal", reason: "secret" },
      seeded: { stage: "failed", revealChecked: false },
    });
    expect(failed).toEqual([
      {
        roundId: engine.roundId,
        failure: { check: "reveal", reason: "secret" },
      },
    ]);
    // The revealed value is kept even though it failed (W-98).
    expect(ctx.store.get(engine.roundId)?.secret).toBe(`0x${"55".repeat(32)}`);
    // A second read of the same round reports nothing again, and no bet goes.
    opened.play.answer(
      "getSnapshot",
      engine.read("won", { secret: `0x${"55".repeat(32)}` }),
    );
    await session.read();
    expect(failed).toHaveLength(1);
    expect(await session.start(BET)).toEqual({
      kind: "refused",
      reason: "round-failed",
    });
  });
});

describe("the terms hash on later Snapshots (W-52)", () => {
  it("fails a book round whose later Snapshot has another package hash", async () => {
    const ctx = await seededSession({ kind: "book" });
    const { opened, session, engine, failed } = ctx;
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", request => {
      const answer = engine.read("won")(request) as { body: unknown };
      const body = structuredClone(answer.body) as {
        config: { packageHash: string };
      };
      body.config.packageHash = `0x${"fe".repeat(32)}`;
      return { ...answer, body } as never;
    });
    await runClock(ctx.opened.clock, session.start(BET));
    const failure = { check: "commitment", reason: "terms" };
    expect(session.round()).toMatchObject({
      verdict: "failed",
      seededFailure: failure,
    });
    expect(failed).toEqual([{ roundId: engine.roundId, failure }]);
  });
});

describe("a config round (W-86, W-87)", () => {
  it("opens the transcript from the commitment's record hash and the Snapshot's seed hash, and signs the first move on it", async () => {
    const ctx = await seededSession({ kind: "config" });
    const { opened, session, engine } = ctx;
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", engine.read("accepted"));
    await runClock(ctx.opened.clock, session.start(BET));
    // The seed hash is on the Snapshot: `T_0` is made, and the round is ready.
    expect(session.round()).toMatchObject({
      verdict: "ready",
      seeded: { kind: "config", stage: "started" },
    });
    // The round is active: the game's pick signs a move linked to `T_0`.
    opened.play.answer("getSnapshot", engine.read("active"));
    await session.read();
    const game = createFakeGame({ gameOrigin: GAME, gameOrigins: [GAME] });
    expect(session.mountGame(mountOf(game)).ok).toBe(true);
    game.send(HELLO);
    opened.play.answer("continueRound", engine.read("won"));
    game.send({
      schema: "se.controller/1",
      type: "action",
      id: "a1",
      verb: "pick",
      args: { step: 0, option: 1 },
    });
    await settleMany();
    const [move] = opened.play.sent("continueRound");
    expect(move).toBeDefined();
    const root = configTranscriptRoot(
      engine.commitment()?.recordHash as Hex,
      engine.seedHash() as Hex,
    );
    const body = move?.body as { typedData: string };
    expect(encodedAs(body.typedData)).toContain(root.slice(2).toLowerCase());
  });

  it("signs no move before the receipt, and none for a round that was refused", async () => {
    const ctx = await seededSession({ kind: "config" });
    const { opened, session, engine } = ctx;
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive(2));
    opened.play.answer("getSnapshot", engine.read("canceled"));
    await runClock(ctx.opened.clock, session.start(BET));
    expect(session.round()?.verdict).toBe("checking");
    expect(session.round()?.cashOutOffered).toBe(false);
  });

  it("recomputes the round seed at the end: a wrong seed hash fails the round", async () => {
    const ctx = await seededSession({ kind: "config" });
    const { opened, session, engine } = ctx;
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", engine.read("accepted"));
    await runClock(ctx.opened.clock, session.start(BET));
    opened.play.answer(
      "getSnapshot",
      engine.read("won", { seedHash: `0x${"66".repeat(32)}` }),
    );
    await session.read();
    expect(session.round()?.seededFailure).toEqual({
      check: "reveal",
      reason: "seed-hash",
    });
  });

  it("shows both seed parts once the round is over, and not before", async () => {
    const ctx = await seededSession({ kind: "config" });
    const { opened, session, engine } = ctx;
    session.setPlayerSeed("mine");
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", engine.read("accepted"));
    await runClock(ctx.opened.clock, session.start(BET));
    expect(session.round()?.seeded?.seed).toBeUndefined();
    opened.play.answer("getSnapshot", engine.read("won"));
    await session.read();
    expect(session.round()?.seeded?.seed).toMatchObject({ typed: "mine" });
    expect(session.round()?.seeded).toMatchObject({ revealChecked: true });
  });
});
