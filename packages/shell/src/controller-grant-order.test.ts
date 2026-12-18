// W-107's order at the grant's effect for a `toasts: "game"` game, with a
// Wrapper whose `onGrant` sends a `status` at once, as the real one does:
// `money`, `autoplayPolicy`, `snapshot`, `layout`, then `status`.

import { describe, expect, it } from "vitest";

import { CONTROLLER_SCHEMA } from "./controller-protocol.ts";
import { mount } from "./fixtures/fake-game.ts";
import {
  controlsHello,
  createHudGame,
  messages,
  MONEY,
} from "./fixtures/fake-hud.ts";
import { snapshot } from "./fixtures/vectors.ts";

describe("the grant's effect (W-107)", () => {
  it("sends a status the Wrapper gives in onGrant after the snapshot and layout", () => {
    const game = createHudGame();
    const bridge = mount(game);
    bridge.money(MONEY);
    bridge.autoplayPolicy({ counts: [10], requireLossLimit: false });
    bridge.sendSnapshot(snapshot("active"));
    game.wiring.onGrant = () => {
      bridge.status("preparing");
    };
    game.send(controlsHello());
    game.posted.length = 0;
    game.send({ schema: CONTROLLER_SCHEMA, type: "controlsAck" });
    expect(messages(game)).toEqual([
      expect.objectContaining({ type: "money" }),
      expect.objectContaining({ type: "autoplayPolicy" }),
      expect.objectContaining({ type: "snapshot" }),
      expect.objectContaining({ type: "layout" }),
      { schema: CONTROLLER_SCHEMA, type: "status", status: "preparing" },
    ]);
  });
});
