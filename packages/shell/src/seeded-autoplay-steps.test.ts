// A run of config rounds through the open session (RFC-010 section D, ADR-027;
// W-13 and W-24 amended for the run only): the shell signs each move and the
// cash-out from the player's strategy through the round's own use case, with
// the canonical text and path (W-20, W-23), marked as the run's answers; the
// game's pick is refused `busy` while the run goes (W-61's "Config rounds").

import { describe, expect, it } from "vitest";

import type { AutoplayRequest } from "./autoplay-types.ts";
import { POLICY } from "./fixtures/autoplay.ts";
import { createFakeGame, HELLO, mountOf } from "./fixtures/fake-game.ts";
import { deferred } from "./fixtures/fake-play.ts";
import { GAME, settleMany } from "./fixtures/play-session.ts";
import { THREE_STEPS } from "./fixtures/seeded-play.ts";
import {
  BET,
  type SeededSession,
  seededSession,
} from "./fixtures/seeded-session.ts";

const RUN: AutoplayRequest = {
  count: 1,
  bet: BET,
  minIntervalMs: 0,
  strategy: { option: { kind: "fixed", option: 2 }, cashOutStep: 2 },
};

/** Lets `ms` pass on the session's clock, settling between each step. */
const pass = async ({ opened }: SeededSession, ms: number): Promise<void> => {
  for (let elapsed = 0; elapsed < ms; elapsed += 50) {
    // oxlint-disable-next-line no-await-in-loop -- one step of the clock at a time
    await settleMany();
    opened.clock.advance(50);
  }
  await settleMany();
};

/** A config session of three steps at `idle`, the game mounted, a run begun. */
const running = async () => {
  const ctx = await seededSession({
    kind: "config",
    engine: { steps: THREE_STEPS, autoplay: POLICY },
  });
  const { opened, session, engine } = ctx;
  opened.play.answer("getSnapshot", engine.idle);
  await session.read();
  const game = createFakeGame({ gameOrigin: GAME, gameOrigins: [GAME] });
  session.mountGame(mountOf(game));
  game.send(HELLO);
  const sources: string[] = [];
  session.onChange((_read, source) => {
    sources.push(source);
  });
  opened.play.answer("startRound", engine.start);
  opened.play.answer("submitPlayerStart", engine.receive());
  opened.play.answer("getSnapshot", engine.read("accepted"));
  expect(session.autoplay(RUN)).toEqual({ ok: true });
  await pass(ctx, 1000);
  return { ...ctx, game, sources };
};

describe("a run of config rounds through the session (ADR-027)", () => {
  it("signs each move and the cash-out from the strategy, as the run's answers", async () => {
    const ctx = await running();
    const { opened, session, engine } = ctx;
    opened.play.answer(
      "continueRound",
      engine.read("active", { version: 3, step: 1 }),
      engine.read("active", { version: 4, step: 2 }),
    );
    opened.play.answer(
      "cashOutRound",
      engine.read("won", { version: 5, step: 2 }),
    );
    // The Wrapper's poll reads the round active at step 0.
    opened.play.answer(
      "getSnapshot",
      engine.read("active", { version: 2, step: 0 }),
    );
    await session.read();
    await pass(ctx, 500);
    // Two moves, then the cash-out at step 2, each signed once.
    expect(opened.play.sent("continueRound")).toHaveLength(2);
    expect(opened.play.sent("cashOutRound")).toHaveLength(1);
    expect(session.autoplayState()).toEqual({
      kind: "stopped",
      reason: "count",
      started: 1,
    });
    expect(ctx.sources.filter(source => source === "autoplay")).toHaveLength(4);
  });

  it("refuses the game's pick busy while the run goes, signing nothing", async () => {
    const ctx = await running();
    const { opened, session, engine, game } = ctx;
    // The run's first move is in flight; the game was shown step 0.
    const held = deferred();
    opened.play.answer("continueRound", held.responder);
    opened.play.answer(
      "getSnapshot",
      engine.read("active", { version: 2, step: 0 }),
    );
    await session.read();
    await settleMany();
    game.posted.length = 0;
    game.send({
      schema: "se.controller/1",
      type: "action",
      id: "g1",
      verb: "pick",
      args: { step: 0, option: 1 },
    });
    await settleMany();
    expect(
      game.posted
        .map(({ message }) => message as { type?: string; reason?: unknown })
        .filter(message => message.type === "reject"),
    ).toEqual([
      { schema: "se.controller/1", type: "reject", id: "g1", reason: "busy" },
    ]);
    // Only the run's own move went.
    expect(opened.play.sent("continueRound")).toHaveLength(1);
  });
});
