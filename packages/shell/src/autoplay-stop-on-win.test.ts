// "Stop on any win" (W-61's win measure; W-111's `stopOnWin`): the run stops
// after a round whose payout is above its bet, a `bigint` comparison in base
// units, for book and config rounds alike; a round that paid its bet back or
// less, or lost, goes on. The ports are the autoplay harness's fakes.

import { describe, expect, it } from "vitest";

import type { AutoplayRequest, AutoplayStrategy } from "./autoplay-types.ts";
import {
  harness,
  playRound,
  read,
  REQUEST,
  steps,
  stopped,
} from "./fixtures/autoplay.ts";

const ACCEPTED = { accepted: true } as const;

const STRATEGY: AutoplayStrategy = {
  option: { kind: "fixed", option: 0 },
  cashOutStep: 2,
};

/** A config run with `stopOnWin`, played to its cash-out at step 2. */
const cashedOut = async (payout: string) => {
  const h = harness(steps("idle", 1));
  expect(
    h.run.begin({ ...REQUEST, strategy: STRATEGY, stopOnWin: true }),
  ).toEqual({ ok: true });
  await h.answer(read(steps("active", 2, 0)));
  await h.settleAct(ACCEPTED, steps("active", 3, 1));
  await h.settleAct(ACCEPTED, steps("active", 4, 2));
  await h.settleAct(ACCEPTED, steps("won", 5, 2, payout));
  return h;
};

describe("stop on any win (W-61, W-111)", () => {
  it("stops after a book round that paid above its bet", async () => {
    const h = harness();
    h.run.begin({ ...REQUEST, stopOnWin: true });
    await playRound(h, 2, "lost");
    expect(h.run.running()).toBe(true);
    h.fire();
    // The book vector's win pays 200 for a bet of 100.
    await playRound(h, 4, "won");
    expect(stopped(h)).toBe("win");
    expect(h.timers).toEqual([]);
  });

  it("goes on after a win without stopOnWin", async () => {
    const h = harness();
    h.run.begin(REQUEST);
    await playRound(h, 2, "won");
    expect(h.run.running()).toBe(true);
  });

  it("stops after a config round that paid above its bet", async () => {
    expect(stopped(await cashedOut("101"))).toBe("win");
  });

  it("goes on after a round that paid its bet back, which is no profit", async () => {
    const h = await cashedOut("100");
    expect(h.run.running()).toBe(true);
    expect(h.timers).toHaveLength(1);
  });

  it("refuses a stopOnWin that is not a boolean", () => {
    const request = {
      ...REQUEST,
      stopOnWin: "yes",
    } as unknown as AutoplayRequest;
    expect(harness().run.begin(request)).toEqual({
      ok: false,
      refusal: "invalid-request",
    });
  });
});
