// W-86, a config round: the board opens on the answer's `seedHash`, in each
// order the answer, the shell's read after it, and the player's next action can
// arrive. A book round's are in seeded-answer-result.test.ts.

import {
  type Bytes32,
  configTranscriptRoot,
} from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import { mountedConfig, sentCopies } from "./fixtures/answer-open.ts";
import { runClock } from "./fixtures/clock-run.ts";
import { changes, pass, statusOf } from "./fixtures/early-result.ts";
import { action, type FakeGame } from "./fixtures/fake-game.ts";
import { deferred, lost } from "./fixtures/fake-play.ts";
import { settleMany } from "./fixtures/play-session.ts";
import { BET } from "./fixtures/seeded-session.ts";
import { canonicalTypedData, typedDataOf } from "./typed-data.ts";

const OTHER_HASH: Bytes32 = `0x${"ab".repeat(32)}`;

const pick = (game: FakeGame): void => {
  game.send(action("p1", 0, 1));
};

describe("a config round's board from the start's answer (W-86)", () => {
  it("opens with the read held, and takes a first pick signed on T_0", async () => {
    const { opened, session, engine, game } = await mountedConfig();
    const answer = await runClock(opened.clock, session.start(BET));
    expect(statusOf(answer)).toBe("active");
    expect(session.round()).toMatchObject({ verdict: "ready" });
    expect(sentCopies(game).at(-1)).toMatchObject({
      status: "active",
      step: 0,
      currentMultiplier: 1,
    });
    expect(await session.start(BET)).toEqual({
      kind: "refused",
      reason: "round-exists",
    });
    opened.play.answer("continueRound", engine.read("active", { step: 1 }));
    pick(game);
    await settleMany();
    const [move] = opened.play.sent("continueRound");
    expect(move?.body).toMatchObject({
      typedData: typedDataOf(canonicalTypedData, {
        kind: "action",
        message: {
          action: "pick row 0 tile 1",
          path: [0],
          round: engine.round,
          sequence: 1,
          previous: configTranscriptRoot(
            String(engine.commitment()?.recordHash) as Bytes32,
            String(engine.seedHash()) as Bytes32,
          ),
        },
      }),
    });
  });

  it.each([1, 9])(
    "is not closed again by a read still starting at version %i",
    async version => {
      const ctx = await mountedConfig();
      const { opened, session, engine, game, read } = ctx;
      const seen = changes(ctx);
      await runClock(opened.clock, session.start(BET));
      opened.play.answer("getSnapshot", engine.read("active", { version: 12 }));
      read.release(engine.read("accepted", { version }));
      await pass(ctx, 1_000);
      expect(sentCopies(game).map(copy => copy.status)).not.toContain(
        "starting",
      );
      expect(seen.map(change => statusOf(change.read))).toEqual([
        "active",
        "active",
      ]);
      // One read past `starting` ends the shell's own reads.
      await pass(ctx, 10_000);
      expect(seen).toHaveLength(2);
    },
  );

  it("drops a read older than the move that overtook it", async () => {
    const { opened, session, engine, game, read } = await mountedConfig();
    await runClock(opened.clock, session.start(BET));
    opened.play.answer(
      "continueRound",
      engine.read("active", { version: 20, step: 1 }),
    );
    pick(game);
    await settleMany();
    read.release(engine.read("active", { version: 12 }));
    await settleMany();
    expect(sentCopies(game).at(-1)).toMatchObject({ version: 20 });
    expect(session.round()).toMatchObject({ outOfSync: false });
  });

  it("fails the round on a read with another seedHash, and signs nothing more", async () => {
    const ctx = await mountedConfig();
    const { opened, session, engine, game, read } = ctx;
    await runClock(opened.clock, session.start(BET));
    read.release(engine.read("active", { version: 12, seedHash: OTHER_HASH }));
    await settleMany();
    expect(ctx.failed).toMatchObject([
      { failure: { check: "reveal", reason: "seed-hash" } },
    ]);
    pick(game);
    await settleMany();
    expect(opened.play.sent("continueRound")).toHaveLength(0);
  });

  it("holds a board opened by a read to that read's seedHash", async () => {
    const ctx = await mountedConfig(fixture => [
      fixture.receive(1, { extra: { seedHash: undefined } }),
    ]);
    const { opened, session, engine, read } = ctx;
    const call = session.start(BET);
    await settleMany();
    read.release(engine.read("active", { version: 12 }));
    await runClock(opened.clock, call);
    opened.play.answer(
      "getSnapshot",
      engine.read("active", { version: 20, seedHash: OTHER_HASH }),
    );
    await session.read();
    expect(ctx.failed).toMatchObject([
      { failure: { check: "reveal", reason: "seed-hash" } },
    ]);
  });

  it.each([
    ["absent", undefined],
    ["upper case", OTHER_HASH.toUpperCase()],
    ["short", "0xab"],
    ["not text", 5],
    ["followed by a newline", `${OTHER_HASH}\n`],
  ])("waits for the read when the answer's seedHash is %s", async (_, hash) => {
    const ctx = await mountedConfig(fixture => [
      fixture.receive(1, { extra: { seedHash: hash } }),
    ]);
    const { opened, session, engine, read } = ctx;
    const call = session.start(BET);
    await settleMany();
    opened.clock.advance(250);
    await settleMany();
    expect(session.round()).toMatchObject({ verdict: "checking" });
    read.release(engine.read("active"));
    expect(statusOf(await runClock(opened.clock, call))).toBe("active");
  });

  it("opens from the resend's answer when the first answer was lost", async () => {
    const { opened, session } = await mountedConfig(engine => [
      lost,
      engine.receive(),
    ]);
    expect(statusOf(await runClock(opened.clock, session.start(BET)))).toBe(
      "active",
    );
  });

  it("opens no board for a refused start", async () => {
    const { opened, session, engine, game, read } = await mountedConfig(
      fixture => [fixture.receive(2, { extra: { seedHash: OTHER_HASH } })],
    );
    let answered = false;
    const call = session.start(BET).then(answer => {
      answered = true;
      return answer;
    });
    await settleMany();
    opened.clock.advance(1_000);
    await settleMany();
    // With the read held, nothing answers a refused start: no board.
    expect(answered).toBe(false);
    read.release(engine.read("canceled"));
    await runClock(opened.clock, call);
    expect(session.round()?.seeded.stage).toBe("refused");
    expect(sentCopies(game).map(copy => copy.status)).not.toContain("active");
  });

  it("reads no more after the session ends", async () => {
    const { opened, session, read, engine } = await mountedConfig();
    await runClock(opened.clock, session.start(BET));
    session.end();
    const reads = opened.play.sent("getSnapshot").length;
    read.release(engine.read("accepted"));
    await settleMany();
    opened.clock.advance(10_000);
    await settleMany();
    expect(opened.play.sent("getSnapshot")).toHaveLength(reads);
  });

  it("never gives the game the round's `starting`, whose version the board repeats", async () => {
    const answer = deferred();
    const ctx = await mountedConfig(() => [answer.responder]);
    const { opened, session, engine, game, read } = ctx;
    const call = session.start(BET);
    await settleMany();
    read.release(engine.read("accepted"));
    await session.read();
    opened.play.answer("getSnapshot", deferred().responder);
    answer.release(engine.receive());
    await runClock(opened.clock, call);
    expect(sentCopies(game).map(copy => copy.status)).not.toContain("starting");
    expect(sentCopies(game).at(-1)).toMatchObject({ status: "active" });
  });

  it("shows nothing of a round answered after the session ended", async () => {
    const answer = deferred();
    const ctx = await mountedConfig(() => [answer.responder]);
    const { opened, session, engine, game } = ctx;
    const call = session.start(BET);
    await settleMany();
    session.end();
    const given = sentCopies(game).length;
    answer.release(engine.receive());
    expect(await runClock(opened.clock, call)).toEqual({
      kind: "session-ended",
    });
    expect(sentCopies(game)).toHaveLength(given);
  });
});
