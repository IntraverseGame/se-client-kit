// T-96's shell half, the rate bound (RFC-013 decisions 43 and 62, W-105): at
// most 20 game messages a second, counted before parsing on every message from
// the frame's source of a game asking for the HUD grant; after 5 s of
// sustained flooding the bridge closes as "game not compatible". An ungranted
// game is never bounded, as before the HUD.

import { describe, expect, it } from "vitest";

import { createRateBound } from "./bridge-rules.ts";
import { CONTROLLER_SCHEMA } from "./controller-protocol.ts";
import { action, createFakeGame, HELLO, mount } from "./fixtures/fake-game.ts";
import {
  controlsHello,
  createHudGame,
  type HudGame,
} from "./fixtures/fake-hud.ts";
import { snapshot } from "./fixtures/vectors.ts";
import { createWallClock } from "./fixtures/wall-clock.ts";

describe("the rate bound", () => {
  it("reads 20 messages a second and ignores the excess", () => {
    const rate = createRateBound();
    const verdicts = Array.from({ length: 25 }, (_, index) => rate(index));
    expect(verdicts.filter(each => each === "read")).toHaveLength(20);
    expect(verdicts.slice(20)).toEqual(
      Array.from({ length: 5 }, () => "ignore"),
    );
    // The next second reads again.
    expect(rate(1000)).toBe("read");
  });

  it("closes after 5 s of sustained flooding, not before", () => {
    const rate = createRateBound();
    let last = "read";
    for (let ms = 0; ms < 5000; ms += 40) last = rate(ms);
    expect(last).toBe("ignore");
    const verdicts: string[] = [];
    for (let ms = 5000; ms < 5040; ms += 1) verdicts.push(rate(ms));
    expect(verdicts).toContain("close");
  });

  it("starts over after a second within the bound", () => {
    const rate = createRateBound();
    for (let ms = 0; ms < 3000; ms += 40) rate(ms);
    // A quiet second: 10 messages only.
    for (let ms = 3000; ms < 4000; ms += 100) rate(ms);
    let last = "read";
    for (let ms = 4000; ms < 8900; ms += 40) last = rate(ms);
    expect(last).toBe("ignore");
  });
});

const CASHOUT = { schema: CONTROLLER_SCHEMA, type: "cashout", id: "c" };

/** A granted session's game whose `hello` asked for `controls`. */
const asking = (): {
  readonly game: HudGame;
  readonly bridge: ReturnType<typeof mount>;
} => {
  const game = createHudGame();
  const bridge = mount(game);
  game.send(controlsHello());
  game.posted.length = 0;
  return { game, bridge };
};

describe("the bridge's bound, for a game asking for the grant", () => {
  it("counts a frame's message before its origin and its parse", () => {
    const { game } = asking();
    // 20 malformed messages from the frame at another origin use the second.
    for (let index = 0; index < 20; index += 1) {
      game.send("junk", { origin: "https://other.example" });
    }
    game.send(CASHOUT);
    expect(game.posted).toEqual([]);
    game.clock.advance(1000);
    game.send(CASHOUT);
    expect(game.posted).toHaveLength(1);
  });

  it("does not count a message from another source", () => {
    const { game } = asking();
    for (let index = 0; index < 50; index += 1) {
      game.send(CASHOUT, { source: {} });
    }
    game.send(CASHOUT);
    expect(game.posted).toHaveLength(1);
  });

  it("closes as not compatible on a sustained flood, sending nothing more", () => {
    const { game, bridge } = asking();
    game.send({ schema: CONTROLLER_SCHEMA, type: "controlsAck" });
    bridge.sendSnapshot(snapshot("active"));
    for (let ms = 0; ms <= 5300; ms += 10) {
      game.send(action("a", 1, 0));
      game.clock.advance(10);
    }
    expect(bridge.state()).toBe("incompatible");
    expect(game.incompatible()).toBe(1);
    const posted = game.posted.length;
    bridge.sendSnapshot(snapshot("won"));
    expect(game.posted).toHaveLength(posted);
  });
});

describe("an ungranted game, as before the HUD", () => {
  it("is never bounded, before its hello or after", () => {
    const clock = createWallClock(0);
    const game = createFakeGame({ clock });
    const bridge = mount(game);
    for (let index = 0; index < 50; index += 1) {
      game.send("junk", { origin: "https://other.example" });
    }
    game.send(HELLO);
    bridge.sendSnapshot(snapshot("active"));
    game.posted.length = 0;
    for (let ms = 0; ms <= 6000; ms += 10) {
      game.send(action("a", 9, 0));
      clock.advance(10);
    }
    expect(bridge.state()).toBe("ready");
    expect(game.posted).toHaveLength(601);
  });

  it("is not bounded in a granted session whose game never asks", () => {
    const game = createHudGame();
    const bridge = mount(game);
    game.send(HELLO);
    for (let index = 0; index < 50; index += 1) game.send(action("a", 9, 0));
    expect(bridge.state()).toBe("ready");
  });
});
