// T-96's shell half, the rate bound (RFC-013 decisions 43 and 62, W-105): at
// most 20 game messages a second, counted before parsing on every message from
// the frame's source; after 5 s of sustained flooding the bridge closes as
// "game not compatible".

import { describe, expect, it } from "vitest";

import { createRateBound } from "./bridge-rules.ts";
import { action, createFakeGame, HELLO, mount } from "./fixtures/fake-game.ts";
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

describe("the bridge's bound", () => {
  it("counts a frame's message before its origin and its parse", () => {
    const clock = createWallClock(0);
    const game = createFakeGame({ clock });
    const bridge = mount(game);
    // 20 malformed messages from the frame at another origin use the second.
    for (let index = 0; index < 20; index += 1) {
      game.send("junk", { origin: "https://other.example" });
    }
    game.send(HELLO);
    expect(bridge.state()).toBe("awaiting-hello");
    clock.advance(1000);
    game.send(HELLO);
    expect(bridge.state()).toBe("ready");
  });

  it("does not count a message from another source", () => {
    const clock = createWallClock(0);
    const game = createFakeGame({ clock });
    const bridge = mount(game);
    for (let index = 0; index < 50; index += 1) {
      game.send(HELLO, { source: {} });
    }
    game.send(HELLO);
    expect(bridge.state()).toBe("ready");
  });

  it("closes as not compatible on a sustained flood, sending nothing more", () => {
    const clock = createWallClock(0);
    const game = createFakeGame({ clock });
    const bridge = mount(game);
    game.send(HELLO);
    bridge.sendSnapshot(snapshot("active"));
    for (let ms = 0; ms <= 5300; ms += 10) {
      game.send(action("a", 1, 0));
      clock.advance(10);
    }
    expect(bridge.state()).toBe("incompatible");
    expect(game.incompatible()).toBe(1);
    const posted = game.posted.length;
    bridge.sendSnapshot(snapshot("won"));
    expect(game.posted).toHaveLength(posted);
  });
});
