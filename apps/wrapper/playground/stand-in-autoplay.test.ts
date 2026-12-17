import type {
  AutoplayRequest,
  SessionRead,
  ValidSnapshotV2,
} from "@intraverse/se-client-shell";
import { describe, expect, it } from "vitest";

import { v2Read } from "../src/fixtures/autoplay-reads.ts";
import { flush } from "../src/fixtures/flush.ts";
import { manualTimers } from "../src/fixtures/manual-timers.ts";
import { createStandInRun } from "./stand-in-autoplay.ts";

const WON = v2Read("book-lifecycle-won");
if (WON.kind !== "snapshot") throw new TypeError("fixture: no Snapshot");

/** A settled round: the won vector, its payout set (its bet is 1.00). */
const result = (payout: string): SessionRead => ({
  kind: "snapshot",
  snapshot: {
    ...WON.snapshot,
    status: payout === "0" ? "lost" : "won",
    payout: { ...WON.snapshot.payout, value: payout },
  } as ValidSnapshotV2,
});

const REQUEST: AutoplayRequest = {
  count: 5,
  bet: { value: "100", unit: "EUR", decimals: 2 },
  minIntervalMs: 1500,
};

/** Runs `request` over rounds that each pay `payout`, to its stop. */
const runOf = (payout: string, request: Partial<AutoplayRequest> = {}) => {
  const timers = manualTimers();
  let starts = 0;
  const reveals: (() => void)[] = [];
  const run = createStandInRun({
    latest: () => WON.snapshot,
    play: () => {
      starts += 1;
      return Promise.resolve(result(payout));
    },
    afterReveal: go => {
      reveals.push(go);
      return () => {};
    },
    setTimeout: timers.setTimeout,
    clearTimeout: handle => {
      timers.clearTimeout(handle as number);
    },
  });
  const begun = run.begin({ ...REQUEST, ...request });
  return { run, begun, timers, starts: () => starts, reveals };
};

/** Plays every round: each interval passes, then each reveal ends. */
const toTheEnd = async (
  played: ReturnType<typeof runOf>,
  rounds = 10,
): Promise<void> => {
  await flush();
  if (rounds === 0 || !played.run.running()) return;
  played.timers.advance(1500);
  played.reveals.shift()?.();
  await toTheEnd(played, rounds - 1);
};

describe("the stand-in's run of autoplay", () => {
  it("plays the count, waiting the interval before each next start", async () => {
    const played = runOf("0", { count: 3 });
    expect(played.begun).toEqual({ ok: true });
    await flush();
    played.timers.advance(1499);
    expect(played.starts()).toBe(1);
    await toTheEnd(played);
    expect(played.run.state()).toEqual({
      kind: "stopped",
      reason: "count",
      started: 3,
    });
  });

  it("starts nothing that could take the net loss past the loss limit", async () => {
    const played = runOf("0", { lossLimit: "250" });
    await toTheEnd(played);
    expect(played.run.state()).toEqual({
      kind: "stopped",
      reason: "loss-limit",
      started: 2,
    });
  });

  it("refuses a loss limit below the bet", () => {
    expect(runOf("0", { lossLimit: "99" }).begun).toEqual({
      ok: false,
      refusal: "loss-limit",
    });
  });

  it("stops once the net profit reaches the win limit", async () => {
    const played = runOf("200", { winLimit: "200" });
    await toTheEnd(played);
    expect(played.run.state()).toEqual({
      kind: "stopped",
      reason: "win-limit",
      started: 2,
    });
  });

  it("stops after a round paid above its bet with stopOnWin", async () => {
    const played = runOf("200", { stopOnWin: true });
    await toTheEnd(played);
    expect(played.run.state()).toEqual({
      kind: "stopped",
      reason: "win",
      started: 1,
    });
  });

  it("does not stop on a win that only returns the bet", async () => {
    const played = runOf("100", { count: 2, stopOnWin: true });
    await toTheEnd(played);
    expect(played.run.state()).toMatchObject({ reason: "count", started: 2 });
  });

  it("holds the next start until the game's reveal ended", async () => {
    const played = runOf("0", { count: 2 });
    await flush();
    played.timers.advance(1500);
    await flush();
    expect(played.starts()).toBe(1);
    played.reveals.shift()?.();
    await flush();
    expect(played.starts()).toBe(2);
  });

  it("lets the round in flight finish after the player's stop", async () => {
    const played = runOf("0");
    played.run.stop("player");
    await toTheEnd(played);
    expect(played.starts()).toBe(1);
    expect(played.run.state()).toEqual({
      kind: "stopped",
      reason: "player",
      started: 1,
    });
  });
});
