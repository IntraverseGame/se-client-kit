// Autoplay through the open session (RFC-005, W-61, T-31): the run's starts are
// W-22's starts of the player-seed rule set on the scripted Play API, each with
// a fresh `idempotencyKey` and the bet copied from the latest Snapshot; the
// next goes only once the result was read and the interval passed on the
// session's clock; its answers reach the UI through `onChange`; the player's
// own start is refused `busy` while it runs; the session's end, the player's
// stop, and a game that cannot show the rounds stop it.

import { describe, expect, it } from "vitest";

import type { AutoplayPolicy } from "./autoplay-policy.ts";
import { POLICY } from "./fixtures/autoplay.ts";
import { createFakeGame, HELLO, mountOf } from "./fixtures/fake-game.ts";
import { GAME, settleMany } from "./fixtures/play-session.ts";
import { createEngine } from "./fixtures/seeded-engine.ts";
import {
  BET,
  type SeededSession,
  seededSession,
} from "./fixtures/seeded-session.ts";

const REQUEST = { count: 2, bet: BET, minIntervalMs: 2500 };

const FIRST_ROUND = "01927c61-4d5e-7f6a-9b7c-8d9e0f1a2b3c";
const SECOND_ROUND = "01927c61-4d5e-7f6a-9b7c-8d9e0f1a2b3d";

/** Lets `ms` pass on the session's clock, settling between each step. */
const pass = async ({ opened }: SeededSession, ms: number): Promise<void> => {
  for (let elapsed = 0; elapsed < ms; elapsed += 50) {
    // oxlint-disable-next-line no-await-in-loop -- one step of the clock at a time
    await settleMany();
    opened.clock.advance(50);
  }
  await settleMany();
};

const policyOption = (policy: AutoplayPolicy | null) =>
  policy === null ? {} : { autoplay: policy };

/**
 * A book session at `idle` with the game mounted, and two rounds scripted. The
 * `idle` Snapshot states `policy` (W-61), the rounds' Snapshots `later`
 * (`null`: none).
 */
const atIdle = async (
  policy: AutoplayPolicy | null = POLICY,
  later: AutoplayPolicy | null = policy,
) => {
  const ctx = await seededSession({ kind: "book" });
  const { opened, session } = ctx;
  const game = createFakeGame({ gameOrigin: GAME, gameOrigins: [GAME] });
  session.mountGame(mountOf(game));
  game.send({ ...HELLO, presentations: ["steps", "playback"] });
  const opening = createEngine({
    kind: "book",
    roundId: FIRST_ROUND,
    ...policyOption(policy),
  });
  const first = createEngine({
    kind: "book",
    roundId: FIRST_ROUND,
    ...policyOption(later),
  });
  const second = createEngine({
    kind: "book",
    roundId: SECOND_ROUND,
    ...policyOption(later),
  });
  opened.play.answer("getSnapshot", opening.idle);
  await session.read();
  for (const engine of [first, second]) {
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", engine.read("won"));
  }
  const changes: string[] = [];
  const sources: string[] = [];
  session.onChange((read, source) => {
    changes.push(read.kind === "snapshot" ? read.snapshot.status : read.kind);
    sources.push(source);
  });
  return { ...ctx, game, changes, sources };
};

describe("autoplay through the session (RFC-005, W-61)", () => {
  it("sends W-22's starts, the next only after the result and the interval", async () => {
    const ctx = await atIdle();
    const { opened, session, sources } = ctx;
    expect(session.autoplay(REQUEST)).toEqual({ ok: true });
    await pass(ctx, 1000);
    // The first round's result was read; the run marks its answers (W-61).
    expect(opened.play.sent("startRound")).toHaveLength(1);
    expect(sources.length).toBeGreaterThan(0);
    expect(new Set(sources)).toEqual(new Set(["autoplay"]));
    expect(session.autoplayState()).toMatchObject({
      kind: "running",
      count: 2,
      left: 1,
    });
    // The player's own start is refused while the run goes; nothing is sent.
    expect(await session.start(BET)).toEqual({
      kind: "refused",
      reason: "busy",
    });
    await pass(ctx, 1000);
    expect(opened.play.sent("startRound")).toHaveLength(1);
    await pass(ctx, 3000);
    const starts = opened.play.sent("startRound");
    expect(starts).toHaveLength(2);
    const keys = starts.map(
      start =>
        (start.body as { readonly idempotencyKey: string }).idempotencyKey,
    );
    expect(new Set(keys).size).toBe(2);
    expect(starts[1]?.body).toMatchObject({
      bet: { value: BET.value, unit: BET.unit },
    });
    await pass(ctx, 1000);
    expect(session.autoplayState()).toMatchObject({
      kind: "stopped",
      reason: "count",
      started: 2,
    });
  });

  it("stops when the session ends", async () => {
    const ctx = await atIdle();
    ctx.session.autoplay(REQUEST);
    await pass(ctx, 500);
    ctx.session.end();
    expect(ctx.session.autoplayState()).toMatchObject({
      kind: "stopped",
      reason: "session-ended",
    });
  });

  it("refuses a run on a session of config rounds", async () => {
    const { opened, session, engine } = await seededSession({ kind: "config" });
    opened.play.answer("getSnapshot", engine.idle);
    await session.read();
    expect(session.autoplay(REQUEST)).toEqual({
      ok: false,
      refusal: "not-book",
    });
    expect(opened.play.sent("startRound")).toHaveLength(0);
  });

  it("stops on the player's stop, and the page hidden", async () => {
    const ctx = await atIdle();
    const { opened, session } = ctx;
    session.autoplay(REQUEST);
    await pass(ctx, 500);
    session.stopAutoplay("hidden");
    await pass(ctx, 10_000);
    expect(opened.play.sent("startRound")).toHaveLength(1);
    expect(session.autoplayState()).toMatchObject({ reason: "hidden" });
  });

  it("refuses a run when the Snapshot states no autoplay policy (W-61)", async () => {
    const { opened, session } = await atIdle(null);
    expect(session.autoplay(REQUEST)).toEqual({
      ok: false,
      refusal: "policy",
    });
    expect(opened.play.sent("startRound")).toHaveLength(0);
  });

  it("stops at once when a later Snapshot removes the policy (W-61)", async () => {
    const ctx = await atIdle(POLICY, null);
    const { opened, session } = ctx;
    expect(session.autoplay(REQUEST)).toEqual({ ok: true });
    await pass(ctx, 1000);
    expect(session.autoplayState()).toMatchObject({
      kind: "stopped",
      reason: "policy",
      started: 1,
    });
    await pass(ctx, 10_000);
    expect(opened.play.sent("startRound")).toHaveLength(1);
  });
});
