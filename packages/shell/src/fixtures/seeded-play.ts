// Test-only: a config round past its receipt, `active` at step 0, with the game
// mounted so a test picks as the game does, and the round's answers scripted
// from the engine (seeded-engine.ts).

import { expect } from "vitest";

import type { SessionRead } from "../session-types.ts";
import { runClock } from "./clock-run.ts";
import { createFakeGame, type FakeGame, HELLO, mountOf } from "./fake-game.ts";
import { lost, type Responder } from "./fake-play.ts";
import { GAME, settleMany } from "./play-session.ts";
import type { ReadOptions } from "./seeded-engine-types.ts";
import {
  BET,
  seededSession,
  type SeededOptions,
  type SeededSession,
} from "./seeded-session.ts";

/** Three steps of three options: a round that can cash out. */
export const THREE_STEPS: readonly {
  readonly index: number;
  readonly optionCount: number;
  readonly multiplier: number;
}[] = [0, 1, 2].map(index => ({ index, optionCount: 3, multiplier: 1.4 }));

export type Playing = SeededSession & {
  readonly game: FakeGame;
  /** The round's Snapshot `active` after `step` moves, as a read's answer. */
  readonly at: (step: number, options?: ReadOptions) => Responder;
  /** The round over with `status` after `step` moves, as a read's answer. */
  readonly closed: (
    status: "won" | "lost" | "canceled",
    step: number,
    options?: ReadOptions,
  ) => Responder;
  /** The round `resolving` after `step` moves, as a read's answer. */
  readonly resolving: (step: number, options?: ReadOptions) => Responder;
  /** The session reads the round, and the Play API answers `answer`. */
  readonly observe: (answer: Responder) => Promise<SessionRead>;
  /**
   * The game's pick: delivered, the microtasks settled, and the reject the
   * bridge sent for it, if any.
   */
  readonly pick: (
    step: number,
    option: number,
  ) => Promise<{ readonly accepted: boolean; readonly reason?: unknown }>;
  /** The typed data and the signature of each action sent, in order. */
  readonly sentActions: () => readonly Record<string, unknown>[];
};

let counter = 0;

/**
 * A started config round, `active` at step 0 (three steps unless `steps` is
 * false: the template's one), with the game mounted and past its hello.
 */
export const playing = async (
  options: SeededOptions & { readonly steps?: boolean } = {},
): Promise<Playing> => {
  const { steps = true, ...rest } = options;
  const ctx = await seededSession({
    ...rest,
    kind: "config",
    engine: { ...(steps ? { steps: THREE_STEPS } : {}), ...rest.engine },
  });
  const { opened, session, engine } = ctx;
  opened.play.answer("startRound", engine.start);
  opened.play.answer("submitPlayerStart", engine.receive());
  opened.play.answer("getSnapshot", engine.read("accepted"));
  await runClock(opened.clock, session.start(BET));
  opened.play.answer("getSnapshot", engine.read("active"));
  await session.read();
  const game = createFakeGame({ gameOrigin: GAME, gameOrigins: [GAME] });
  if (!session.mountGame(mountOf(game)).ok) throw new Error("fixture: mount");
  game.send(HELLO);
  const pick: Playing["pick"] = async (step, option) => {
    const before = game.posted.length;
    counter += 1;
    game.send({
      schema: "se.controller/1",
      type: "action",
      id: `p${counter}`,
      verb: "pick",
      args: { step, option },
    });
    await settleMany();
    const rejected = game.posted
      .slice(before)
      .map(({ message }) => message as { type?: string; reason?: unknown })
      .find(message => message.type === "reject");
    return rejected === undefined
      ? { accepted: true }
      : { accepted: false, reason: rejected.reason };
  };
  return {
    ...ctx,
    game,
    // Each move raises the Snapshot's `version`, as the engine's does.
    at: (step, extra) =>
      engine.read("active", { version: 2 + step, ...extra, step }),
    closed: (status, step, extra) =>
      engine.read(status, { version: 3 + step, ...extra, step }),
    resolving: (step, extra) =>
      engine.read("resolving", { version: 2 + step, ...extra, step }),
    observe: answer => {
      opened.play.answer("getSnapshot", answer);
      return session.read();
    },
    pick,
    sentActions: () =>
      [
        ...opened.play.sent("continueRound"),
        ...opened.play.sent("cashOutRound"),
      ].map(request => request.body as Record<string, unknown>),
  };
};

/** A started round whose first move went out lost, then with `answers`. */
export const lostMove = async (...answers: Responder[]): Promise<Playing> => {
  const ctx = await playing();
  ctx.opened.play.answer("continueRound", lost, ...answers);
  expect(await ctx.pick(0, 1)).toEqual({ accepted: true });
  return ctx;
};
