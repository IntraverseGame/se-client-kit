// RFC-011 section F, W-100: with overlap, a read never reaches the UI as an
// ended Snapshot of a held round before its result is released. The shell's
// own reads (W-16's poll, "Check again") answer that round's latest copy that
// had not ended, and W-86's background read hands it to no listener, as the
// game is not given it; so a later bet's result never shows ahead of an
// earlier one, nor twice. A read that ends the first held round releases it
// whether or not a bridge is mounted; only the game's copy waits for one.

import { describe, expect, it } from "vitest";

import { pass } from "./fixtures/early-result.ts";
import { createFakeGame, HELLO, mountOf } from "./fixtures/fake-game.ts";
import { deferred, type Responder } from "./fixtures/fake-play.ts";
import {
  copies,
  otherRound,
  overlapping,
  receiveFor,
} from "./fixtures/overlap.ts";
import type { Engine } from "./fixtures/seeded-engine-types.ts";
import { BET } from "./fixtures/seeded-session.ts";
import type { SessionRead } from "./session-types.ts";
import { isRoundOver } from "./snapshot-reading.ts";

/** Whether `read` shows round `roundId` over. */
const endedOf =
  (roundId: string) =>
  (read: SessionRead): boolean =>
    read.kind === "snapshot" &&
    read.snapshot.roundId === roundId &&
    isRoundOver(read.snapshot);

/** The round id and payout a read shows, `undefined` for no Snapshot. */
const shownOf = (
  read: SessionRead,
):
  | { readonly roundId: string | undefined; readonly payout: unknown }
  | undefined =>
  read.kind === "snapshot"
    ? { roundId: read.snapshot.roundId, payout: read.snapshot.payout }
    : undefined;

describe("a read of a held round before its result is released (RFC-011 section F)", () => {
  it("never reaches the UI ended: B's read lands won while A is unreleased", async () => {
    const ctx = await overlapping();
    const { opened, session, engine: a, results } = ctx;
    const b = otherRound();
    const told: SessionRead[] = [];
    session.onChange(read => told.push(read));
    const gate = deferred();
    opened.play.answer("startRound", a.start, b.start);
    opened.play.answer("submitPlayerStart", gate.responder);
    opened.play.answer("submitPlayerStart", receiveFor(b));
    // Every read shows the newest round, B, won.
    for (let read = 0; read < 20; read += 1) {
      opened.play.answer("getSnapshot", b.read("won"));
    }
    const bets = [session.start(BET), session.start(BET)];
    await pass(ctx, 3_000);
    expect(results).toEqual([]);
    // W-86's background read of B landed: nothing of it reached the UI.
    expect(opened.play.sent("getSnapshot").length).toBeGreaterThan(1);
    expect(told.filter(endedOf(b.roundId))).toEqual([]);
    // The W-16 poll and "Check again" show B as it was before it ended.
    const reads = [await session.read(), await session.checkAgain()];
    expect(reads.filter(endedOf(b.roundId))).toEqual([]);
    expect(reads.map(read => shownOf(read))).toEqual([
      { roundId: b.roundId, payout: undefined },
      { roundId: b.roundId, payout: undefined },
    ]);
    // A's answer comes: A's result, then B's, in bet order.
    gate.release(receiveFor(a));
    await pass(ctx, 1_000);
    await Promise.all(bets);
    expect(results.map(result => result.round.roundId)).toEqual([
      a.roundId,
      b.roundId,
    ]);
    // Released, B's read shows it over again.
    expect(endedOf(b.roundId)(await session.read())).toBe(true);
  });
});

/** Reads of `engine`'s round: `waiting`, then `won` once `end` is called. */
const readsOf = (engine: Engine) => {
  let over = false;
  const responder: Responder = request =>
    engine.read(over ? "won" : "waiting")(request);
  return {
    responder,
    end: () => {
      over = true;
    },
  };
};

describe("a read that ends the first held round (RFC-011 section F)", () => {
  it("while the game is remounting: the round is released, and the new game given it after its hello", async () => {
    const ctx = await overlapping();
    const { opened, session, engine, results } = ctx;
    opened.play.answer("startRound", engine.start);
    // Accepted with no result: the newest round waits for the read (W-86).
    opened.play.answer("submitPlayerStart", engine.receive(1));
    const reads = readsOf(engine);
    for (let read = 0; read < 20; read += 1) {
      opened.play.answer("getSnapshot", reads.responder);
    }
    void session.start(BET);
    await pass(ctx, 2_000);
    expect(results).toEqual([]);
    // The game is mounted again; its `hello` has not come yet.
    const game = createFakeGame();
    session.mountGame(mountOf(game));
    reads.end();
    await session.read();
    expect(results.map(result => result.round.roundId)).toEqual([
      engine.roundId,
    ]);
    expect(copies(game)).toEqual([]);
    game.send({
      ...HELLO,
      presentations: ["playback"],
      capabilities: ["overlap"],
    });
    expect(copies(game)).toContainEqual([engine.roundId, "won"]);
  });
});
