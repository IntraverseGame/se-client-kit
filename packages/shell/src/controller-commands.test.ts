// T-96's shell half, a granted game's commands (W-105, W-106, W-111): `start`'s
// reject order (`not_now`, `stale`, `not_on_ladder`, `too_soon` with the gap
// `max(minIntervalMs, 500 ms)`, `no_activation`, `insufficient` only after the
// consumption, `cancelled` from the confirm), check then consume and the
// withdrawal on a failed self-check, `stake`, `cashout` and a granted `action`
// read but not consumed, `autoplay`'s order, and the pending bound.

import { describe, expect, it } from "vitest";

import { CONTROLLER_SCHEMA } from "./controller-protocol.ts";
import { action } from "./fixtures/fake-game.ts";
import {
  amount,
  flush,
  granted,
  messages,
  MONEY,
} from "./fixtures/fake-hud.ts";
import { snapshot } from "./fixtures/vectors.ts";

const S = CONTROLLER_SCHEMA;
const start = (id: string, value = "100"): unknown => ({
  schema: S,
  type: "start",
  id,
  amount: value,
});
const ok = (id: string): unknown => ({ schema: S, type: "ok", id });
const reject = (id: string, reason: string): unknown => ({
  schema: S,
  type: "reject",
  id,
  reason,
});

describe("start's reject order (W-105)", () => {
  it.each([
    ["the frame inert", { live: false }],
    ["a free bet armed", { freeBetArmed: true }],
    ["a Wrapper autoplay run", { autoplayRunning: true }],
  ])("answers not_now first, with %s", (_name, state) => {
    const game = granted();
    Object.assign(game.state, state);
    game.send(start("s", "7"));
    expect(messages(game)).toEqual([reject("s", "not_now")]);
    expect(game.activation.consumed).toBe(0);
  });

  it("answers stale for an amount that is not the armed stake", () => {
    const game = granted();
    game.send(start("s", "200"));
    expect(messages(game)).toEqual([reject("s", "stale")]);
  });

  it("answers not_on_ladder for an armed stake off the ladder", () => {
    const game = granted();
    game.bridge.money({ ...MONEY, armed: { value: "300", formatted: "€3" } });
    game.posted.length = 0;
    game.send(start("s", "300"));
    expect(messages(game)).toEqual([reject("s", "not_on_ladder")]);
  });

  it("answers too_soon in flight and within max(minIntervalMs, 500 ms)", async () => {
    const game = granted();
    game.send(start("a"));
    game.send(start("b"));
    expect(messages(game)).toEqual([reject("b", "too_soon")]);
    game.starts[0]?.resolve(true);
    await flush();
    game.activation.active = true;
    game.clock.advance(499);
    game.send(start("c"));
    game.clock.advance(1);
    game.activation.active = true;
    game.send(start("d"));
    expect(messages(game).slice(1)).toEqual([ok("a"), reject("c", "too_soon")]);
    expect(game.starts).toHaveLength(2);
    game.state.minIntervalMs = 2000;
    game.starts[1]?.resolve(true);
    await flush();
    game.clock.advance(1999);
    game.activation.active = true;
    game.send(start("e"));
    expect(messages(game).at(-1)).toEqual(reject("e", "too_soon"));
  });

  it("checks activation, then consumes it: one start per press", async () => {
    const game = granted();
    game.activation.active = false;
    game.send(start("a"));
    expect(messages(game)).toEqual([reject("a", "no_activation")]);
    game.activation.active = true;
    game.send(start("b"));
    expect(game.activation.consumed).toBe(1);
    expect(game.activation.active).toBe(false);
    game.starts[0]?.resolve(true);
    await flush();
    expect(messages(game).at(-1)).toEqual(ok("b"));
  });

  it("refuses while the Wrapper's own press marks the activation", () => {
    const game = granted();
    game.activation.wrapperMark = true;
    game.send(start("a"));
    expect(messages(game)).toEqual([reject("a", "no_activation")]);
    expect(game.activation.consumed).toBe(0);
  });

  it("withdraws the grant when the self-check fails", () => {
    const game = granted();
    game.activation.consumes = false;
    game.send(start("a"));
    expect(messages(game)).toEqual([
      { schema: S, type: "controls", granted: false, sdk: { status: "ok" } },
      // The band was 0 already: only the settings follow.
      { schema: S, type: "settings", turbo: false },
      reject("a", "no_activation"),
    ]);
    expect(game.grants).toEqual(["effective", "withdrawn"]);
  });

  it("tells insufficient only after the press was consumed", () => {
    const game = granted();
    game.state.balance = "99";
    game.activation.active = false;
    game.send(start("a"));
    game.activation.active = true;
    game.send(start("b"));
    expect(messages(game)).toEqual([
      reject("a", "no_activation"),
      reject("b", "insufficient"),
    ]);
    expect(game.activation.consumed).toBe(1);
  });

  it("asks the confirm above the baseline, counting it in flight", async () => {
    const game = granted();
    game.bridge.money({ ...MONEY, armed: amount("200") });
    game.posted.length = 0;
    game.send(start("a", "200"));
    expect(game.confirms).toHaveLength(1);
    game.activation.active = true;
    game.send(start("b", "200"));
    expect(messages(game)).toEqual([reject("b", "too_soon")]);
    game.confirms[0]?.resolve(false);
    await flush();
    expect(messages(game).at(-1)).toEqual(reject("a", "cancelled"));
    expect(game.starts).toHaveLength(0);
    game.activation.active = true;
    game.send(start("c", "200"));
    game.confirms[1]?.resolve(true);
    await flush();
    expect(game.starts).toHaveLength(1);
  });

  it("goes straight through at or below the baseline, and answers failed", async () => {
    const game = granted();
    game.send(start("a"));
    expect(game.confirms).toHaveLength(0);
    game.starts[0]?.resolve(false);
    await flush();
    expect(messages(game)).toEqual([reject("a", "failed")]);
  });
});

describe("stake, cashout, a granted action, revealed (W-105)", () => {
  it("arms a stake on the ladder, with no activation", () => {
    const game = granted();
    game.activation.active = false;
    game.send({ schema: S, type: "stake", id: "k", amount: "200" });
    game.send({ schema: S, type: "stake", id: "l", amount: "300" });
    game.state.live = false;
    game.send({ schema: S, type: "stake", id: "m", amount: "200" });
    expect(messages(game)).toEqual([
      ok("k"),
      reject("l", "not_on_ladder"),
      reject("m", "not_now"),
    ]);
    expect(game.armed).toEqual(["200"]);
  });

  it("cashes out on an activation read, never consumed", async () => {
    const game = granted();
    game.state.cashOutOpen = false;
    game.send({ schema: S, type: "cashout", id: "a" });
    game.state.cashOutOpen = true;
    game.activation.active = false;
    game.send({ schema: S, type: "cashout", id: "b" });
    game.activation.active = true;
    game.send({ schema: S, type: "cashout", id: "c" });
    game.cashOuts[0]?.resolve(true);
    await flush();
    expect(messages(game)).toEqual([
      reject("a", "not_now"),
      reject("b", "no_activation"),
      ok("c"),
    ]);
    expect(game.activation.consumed).toBe(0);
  });

  it("answers a granted pick ok or reject, after W-38's checks and a read", async () => {
    const game = granted();
    game.bridge.sendSnapshot(snapshot("active"));
    game.posted.length = 0;
    game.activation.active = false;
    game.send(action("p1", 1, 0));
    game.activation.active = true;
    game.send(action("p2", 9, 0));
    game.send(action("p3", 1, 0));
    await game.settle({ accepted: true });
    game.state.autoplayRunning = true;
    game.send(action("p4", 1, 0));
    expect(messages(game)).toEqual([
      reject("p1", "no_activation"),
      reject("p2", "not_legal"),
      ok("p3"),
      reject("p4", "not_now"),
    ]);
    expect(game.activation.consumed).toBe(0);
  });

  it("answers revealed with an id ok, and ignores an id from an ungranted game", () => {
    const game = granted();
    game.send({ schema: S, type: "revealed", id: "r" });
    expect(messages(game)).toEqual([ok("r")]);
    game.bridge.withdrawGrant();
    game.posted.length = 0;
    game.send({ schema: S, type: "revealed", id: "r2" });
    expect(messages(game)).toEqual([]);
  });

  it("ignores a ninth pending command and a pending id", () => {
    const game = granted();
    for (let index = 0; index < 9; index += 1) {
      game.send({ schema: S, type: "cashout", id: `c${index}` });
    }
    game.send({ schema: S, type: "cashout", id: "c0" });
    expect(game.cashOuts).toHaveLength(8);
    expect(messages(game)).toEqual([]);
  });
});

const request = (id: string, extra = {}): unknown => ({
  schema: S,
  type: "autoplay",
  id,
  rounds: 10,
  ...extra,
});

describe("autoplay's order (W-111)", () => {
  it("checks the off state before the fields, then the dialog, 10 s, activation", async () => {
    const game = granted();
    game.send(request("a", { lossLimit: "01" }));
    game.bridge.autoplayPolicy({ counts: [10, 25], requireLossLimit: true });
    game.posted.length = 0;
    game.send(request("b", { lossLimit: "01" }));
    game.send(request("c", { rounds: 11 }));
    game.state.autoplayDialogOpen = true;
    game.send(request("d"));
    game.state.autoplayDialogOpen = false;
    game.activation.active = false;
    game.send(request("e"));
    game.activation.active = true;
    game.send(request("f", { lossLimit: "500", stopOnWin: true }));
    game.send(request("g"));
    expect(game.autoplays.map(each => each.request)).toEqual([
      { rounds: 10, lossLimit: "500", stopOnWin: true },
    ]);
    game.autoplays[0]?.answer.resolve("cancelled");
    await flush();
    expect(messages(game)).toEqual([
      reject("d", "not_now"),
      reject("e", "no_activation"),
      reject("g", "too_soon"),
      reject("f", "cancelled"),
    ]);
    expect(game.activation.consumed).toBe(0);
  });

  it("answers not_now with autoplay off, a free bet, or a run", () => {
    const game = granted();
    game.send(request("a"));
    game.bridge.autoplayPolicy({ counts: [10], requireLossLimit: false });
    game.state.freeBetArmed = true;
    game.send(request("b"));
    game.state.freeBetArmed = false;
    game.state.autoplayRunning = true;
    game.send(request("c"));
    expect(
      messages(game).filter(each => JSON.stringify(each).includes("reject")),
    ).toEqual([
      reject("a", "not_now"),
      reject("b", "not_now"),
      reject("c", "not_now"),
    ]);
  });
});
