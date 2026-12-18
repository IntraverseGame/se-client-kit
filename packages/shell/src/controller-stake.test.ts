// A granted game's `stake` (W-105, W-107): on the ladder, else `not_on_ladder`;
// `not_now` while the frame is inert or a free bet is armed; no activation. The Wrapper arms the
// stake first and sends the `money` carrying it before it returns, so that
// `money` reaches the game before the `ok`; when no `money` with that stake
// went (it failed its own check, or the Wrapper sent none), `failed`.

import { describe, expect, it } from "vitest";

import { CONTROLLER_SCHEMA } from "./controller-protocol.ts";
import { amount, granted, messages } from "./fixtures/fake-hud.ts";

const S = CONTROLLER_SCHEMA;
const stake = (id: string, value: string): unknown => ({
  schema: S,
  type: "stake",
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

describe("stake (W-105)", () => {
  it("sends the money carrying the new stake, then its ok, with no activation", () => {
    const game = granted();
    game.activation.active = false;
    game.send(stake("k", "200"));
    expect(messages(game)).toEqual([
      expect.objectContaining({ type: "money", armed: amount("200") }),
      ok("k"),
    ]);
    expect(game.armed).toEqual(["200"]);
  });

  it("answers ok to the stake already armed, its money unchanged", () => {
    const game = granted();
    game.send(stake("k", "100"));
    expect(messages(game)).toEqual([ok("k")]);
  });

  it("refuses off the ladder, and while the frame is inert, arming nothing", () => {
    const game = granted();
    game.send(stake("l", "300"));
    game.state.live = false;
    game.send(stake("m", "200"));
    expect(messages(game)).toEqual([
      reject("l", "not_on_ladder"),
      reject("m", "not_now"),
    ]);
    expect(game.armed).toEqual([]);
  });

  it("answers not_now while a free bet is armed, arming nothing", () => {
    const game = granted();
    game.state.freeBetArmed = true;
    game.send(stake("k", "200"));
    expect(messages(game)).toEqual([reject("k", "not_now")]);
    expect(game.armed).toEqual([]);
  });

  it("answers failed when the money with the stake fails its own check", () => {
    const game = granted();
    const { money } = game.wiring;
    // The Wrapper's `formatted` is over 64 characters: no `money` goes.
    game.wiring.money = next => {
      money?.({ ...next, armed: { value: "200", formatted: "€".repeat(65) } });
    };
    game.send(stake("k", "200"));
    expect(messages(game)).toEqual([reject("k", "failed")]);
  });

  it("answers failed when the Wrapper sends no money, or its arm throws", () => {
    const game = granted();
    delete game.wiring.money;
    game.send(stake("k", "200"));
    game.wiring.money = () => {
      throw new Error("the Wrapper's arm failed");
    };
    game.send(stake("l", "500"));
    // The armed stake is still the last money's: a start at 500 is stale.
    game.send({ schema: S, type: "start", id: "s", amount: "500" });
    expect(messages(game)).toEqual([
      reject("k", "failed"),
      reject("l", "failed"),
      reject("s", "stale"),
    ]);
  });
});
