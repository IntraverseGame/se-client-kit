// The activation port's life (W-104, W-106): the bridge disposes it once the
// grant ends or is never taken, the bridge's close included, so the Wrapper's
// presses are its own again and no later grant runs without it; a grant in
// effect keeps it.

import { describe, expect, it } from "vitest";

import { CONTROLLER_SCHEMA } from "./controller-protocol.ts";
import { mount } from "./fixtures/fake-game.ts";
import {
  amount,
  controlsHello,
  createHudGame,
  granted,
  messages,
  MONEY,
} from "./fixtures/fake-hud.ts";

const S = CONTROLLER_SCHEMA;
const HELLO = {
  schema: S,
  type: "hello",
  presentations: ["steps"],
  statuses: [
    "idle",
    "starting",
    "active",
    "resolving",
    "won",
    "lost",
    "canceled",
  ],
};

describe("the activation port's release (W-104)", () => {
  it("keeps it while the grant is in effect, and releases it on a withdrawal", () => {
    const game = granted();
    expect(game.activation.disposed).toBe(0);
    game.bridge.withdrawGrant();
    expect(game.activation.disposed).toBe(1);
  });

  it("releases it for a game that never asks for controls", () => {
    const game = createHudGame();
    mount(game);
    game.send(HELLO);
    expect(game.activation.disposed).toBe(1);
  });

  it("releases it when the grant is refused", () => {
    const game = createHudGame();
    game.activation.supported = false;
    mount(game);
    game.send(controlsHello());
    expect(game.activation.disposed).toBe(1);
  });

  it("releases it at the ack's deadline, before a late ack", () => {
    const game = createHudGame();
    mount(game);
    game.send(controlsHello());
    expect(game.activation.disposed).toBe(0);
    game.clock.advance(5000);
    expect(game.activation.disposed).toBe(1);
  });

  it("ends the grant when the bridge closes as not compatible: nothing sent, no reload", () => {
    const game = granted();
    for (let ms = 0; ms <= 5300; ms += 10) {
      game.send({ schema: S, type: "cashout", id: "c" });
      game.clock.advance(10);
    }
    expect(game.bridge.state()).toBe("incompatible");
    game.posted.length = 0;
    game.bridge.money({ ...MONEY, armed: amount("200") });
    game.bridge.autoplayPolicy({ counts: [10], requireLossLimit: false });
    game.bridge.status("settling");
    expect(messages(game)).toEqual([]);
    expect(game.grants).toEqual(["effective"]);
    expect(game.activation.disposed).toBe(1);
  });
});
