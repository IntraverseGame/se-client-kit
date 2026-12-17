// A run of config rounds (RFC-010 section D, ADR-027; W-61's "Config rounds"):
// the shell takes each step's action from the player's strategy, one at a
// time, through the round's use case; it never acts twice at a step (W-15); an
// action that is not legal stops the run with the round left to the player;
// every rule of a book run applies, the limits on the run's net in `bigint`
// base units included. The ports are the autoplay harness's fakes.

import { describe, expect, it } from "vitest";

import type { AutoplayRequest, AutoplayStrategy } from "./autoplay-types.ts";
import {
  BET,
  harness,
  read,
  REQUEST,
  steps,
  stopped,
} from "./fixtures/autoplay.ts";
import { scriptedRandom } from "./fixtures/seeded.ts";

const ACCEPTED = { accepted: true } as const;

const STRATEGY: AutoplayStrategy = {
  option: { kind: "fixed", option: 0 },
  cashOutStep: 2,
};

const ONE: AutoplayRequest = { ...REQUEST, count: 1, strategy: STRATEGY };

/** A run begun on an idle config session, its first start answered `active`. */
const begun = async (request: AutoplayRequest = ONE) => {
  const h = harness(steps("idle", 1));
  expect(h.run.begin(request)).toEqual({ ok: true });
  await h.answer(read(steps("active", 2, 0)));
  return h;
};

const move = (step: number, option = 0) => ({
  kind: "move",
  pick: { step, option },
});

describe("a run of config rounds (ADR-027)", () => {
  it("moves at each step from the strategy, then cashes out at its step", async () => {
    const h = await begun();
    expect(h.acts).toEqual([move(0)]);
    await h.settleAct(ACCEPTED, steps("active", 3, 1));
    expect(h.acts).toEqual([move(0), move(1)]);
    await h.settleAct(ACCEPTED, steps("active", 4, 2));
    expect(h.acts).toEqual([move(0), move(1), { kind: "cash-out" }]);
    await h.settleAct(ACCEPTED, steps("won", 5, 2, "250"));
    expect(h.run.state()).toEqual({
      kind: "stopped",
      reason: "count",
      started: 1,
    });
    expect(h.acts).toHaveLength(3);
  });

  it("plays every step when the cash-out step is past the last", async () => {
    const h = await begun({
      ...ONE,
      strategy: { ...STRATEGY, cashOutStep: 9 },
    });
    await h.settleAct(ACCEPTED, steps("active", 3, 1));
    await h.settleAct(ACCEPTED, steps("active", 4, 2));
    expect(h.acts).toEqual([move(0), move(1), move(2)]);
  });

  it("draws a random option from the injected source, uniformly per step", async () => {
    const draws = [5, 7].map(value => {
      const bytes = new Uint8Array(4);
      new DataView(bytes.buffer).setUint32(0, value);
      return bytes;
    });
    const h = harness(steps("idle", 1), { random: scriptedRandom(...draws) });
    h.run.begin({
      ...ONE,
      strategy: { option: { kind: "random" }, cashOutStep: 3 },
    });
    await h.answer(read(steps("active", 2, 0)));
    await h.settleAct(ACCEPTED, steps("active", 3, 1));
    // Three options at steps 0 and 1: 5 % 3 and 7 % 3.
    expect(h.acts).toEqual([move(0, 2), move(1, 1)]);
  });

  it("stops not-legal, signing nothing more, when the option is not legal", async () => {
    const h = await begun({
      ...ONE,
      strategy: { ...STRATEGY, option: { kind: "fixed", option: 3 } },
    });
    await h.settleAct({ accepted: false, reason: "not_legal" });
    expect(stopped(h)).toBe("not-legal");
    // The round waits for the player: a later read acts on nothing.
    h.see(steps("active", 3, 0));
    expect(h.acts).toHaveLength(1);
    expect(h.starts).toHaveLength(1);
  });

  it("waits for the next read while the round is busy or not ready", async () => {
    const h = await begun();
    await h.settleAct({ accepted: false, reason: "not_active" });
    expect(h.run.running()).toBe(true);
    expect(h.acts).toHaveLength(1);
    h.see(steps("active", 3, 0));
    expect(h.acts).toEqual([move(0), move(0)]);
    await h.settleAct({ accepted: false, reason: "busy" });
    expect(h.run.running()).toBe(true);
  });

  it("stops on any other refusal, failing closed", async () => {
    const h = await begun();
    await h.settleAct({ accepted: false, reason: "invalid" });
    expect(stopped(h)).toBe("error");
  });

  it("never acts twice at a step it acted at, an older read included (W-15)", async () => {
    const h = await begun();
    // The move went, but its answer still shows step 0.
    await h.settleAct(ACCEPTED, steps("active", 3, 0));
    h.see(steps("active", 2, 0));
    expect(h.acts).toEqual([move(0)]);
    h.see(steps("active", 4, 1));
    expect(h.acts).toEqual([move(0), move(1)]);
  });

  it("takes one action at a time: a read while one is in flight waits", async () => {
    const h = await begun();
    h.see(steps("active", 3, 1));
    expect(h.acts).toEqual([move(0)]);
    // The read that landed meanwhile is acted on once the move settles.
    await h.settleAct(ACCEPTED);
    expect(h.acts).toEqual([move(0), move(1)]);
  });

  it("acts on nothing once the player stopped the run", async () => {
    const h = await begun();
    h.run.stop("player");
    await h.settleAct(ACCEPTED, steps("active", 3, 1));
    expect(h.acts).toEqual([move(0)]);
  });

  it("refuses a strategy that does not fit the rounds, sending nothing", () => {
    const config = harness(steps("idle", 1));
    expect(config.run.begin(REQUEST)).toEqual({
      ok: false,
      refusal: "strategy",
    });
    expect(
      config.run.begin({
        ...ONE,
        strategy: { ...STRATEGY, cashOutStep: 0 },
      }),
    ).toEqual({ ok: false, refusal: "strategy" });
    expect(config.starts).toEqual([]);
    const book = harness();
    expect(book.run.begin(ONE)).toEqual({ ok: false, refusal: "strategy" });
    expect(book.starts).toEqual([]);
  });

  it("keeps the loss limit on the run's net in bigint base units", async () => {
    // The first round is lost: the net is -100, and a second bet of 100
    // would take the loss to 200, past 150.
    const h = await begun({ ...ONE, count: 3, lossLimit: "150" });
    h.see(steps("lost", 3, 1, "0"));
    expect(stopped(h)).toBe("loss-limit");
    expect(h.starts).toEqual([BET]);
  });

  it("stops at a win limit beyond a JS number's precision, exactly", async () => {
    // 2^53 + 1: a float would read the net as 2^53 and miss the limit.
    const h = await begun({ ...ONE, count: 3, winLimit: "9007199254740993" });
    await h.settleAct(ACCEPTED, steps("active", 3, 1));
    await h.settleAct(ACCEPTED, steps("active", 4, 2));
    await h.settleAct(ACCEPTED, steps("won", 5, 2, "9007199254741093"));
    expect(stopped(h)).toBe("win-limit");
  });
});
