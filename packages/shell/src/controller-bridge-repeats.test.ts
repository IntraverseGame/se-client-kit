// W-86: the copies of a round the bridge leaves out, to a game without
// `overlap`.

import { describe, expect, it } from "vitest";

import { sentCopies } from "./fixtures/answer-open.ts";
import { createFakeGame, HELLO, mount } from "./fixtures/fake-game.ts";
import { snapshot } from "./fixtures/vectors.ts";

describe("a board at its `starting` copy's version (W-86)", () => {
  it("is left to the read, whose higher version the game takes", () => {
    const game = createFakeGame();
    const bridge = mount(game);
    game.send(HELLO);
    bridge.sendSnapshot({ ...snapshot("starting"), version: 2 });
    bridge.sendSnapshot({ ...snapshot("active"), version: 2 });
    for (const version of [12, 13, 14]) {
      bridge.sendSnapshot({ ...snapshot("active"), version }, true);
    }
    expect(sentCopies(game).map(copy => [copy.status, copy.version])).toEqual([
      ["starting", 2],
      ["active", 12],
    ]);
  });
});
