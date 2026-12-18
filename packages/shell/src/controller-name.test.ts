// T-95, the shell's half (W-38's `hello`, ADR-022): the optional `controller`
// of a `hello` is an open name, 1 to 32 characters from `[a-z0-9-]`. A
// well-formed name is accepted whether or not a Wrapper knows it, alone or
// beside `capabilities`; anything else fails the whole `hello`, as an unknown
// field still does. The bridge passes the name on once, with the
// capabilities, after a compatible `hello`, and sends the game nothing for it.

import { describe, expect, it } from "vitest";

import { createFakeGame, HELLO, mount } from "./fixtures/fake-game.ts";
import { parseGameMessage } from "./game-message.ts";

describe("the hello's `controller` (ADR-022)", () => {
  it.each(["vertical", "horizontal", "a", "side-2", "x".repeat(32)])(
    "accepts the well-formed name %s, known or not",
    controller => {
      const hello = { ...HELLO, controller };
      expect(parseGameMessage(hello)).toEqual({
        kind: "hello",
        message: hello,
      });
    },
  );

  it("accepts it beside `capabilities`", () => {
    const hello = { ...HELLO, capabilities: ["inset"], controller: "vertical" };
    expect(parseGameMessage(hello)).toEqual({ kind: "hello", message: hello });
  });

  it("leaves a hello without it as it was", () => {
    expect(parseGameMessage(HELLO)).toEqual({ kind: "hello", message: HELLO });
    expect(Object.hasOwn(HELLO, "controller")).toBe(false);
  });

  it.each([
    ["an empty name", ""],
    ["a name of 33 characters", "x".repeat(33)],
    ["an upper-case letter", "Vertical"],
    ["a space", "vertical "],
    ["an underscore", "side_rail"],
    ["a number", 1],
    ["a boolean", true],
    ["null", null],
    ["undefined", undefined],
    ["a list", ["vertical"]],
    ["an object", { name: "vertical" }],
  ])("ignores a hello whose controller is %s", (_name, controller) => {
    expect(parseGameMessage({ ...HELLO, controller }).kind).toBe("ignored");
  });

  it("still ignores a hello with a field outside its set", () => {
    expect(
      parseGameMessage({ ...HELLO, controller: "vertical", layout: "side" })
        .kind,
    ).toBe("ignored");
  });
});

/** What the Wrapper is told after `hello` is sent twice. */
const told = (hello: unknown): unknown[] => {
  const seen: unknown[] = [];
  const game = createFakeGame({
    onCapabilities: (capabilities, asks) => {
      seen.push([capabilities, asks?.controller]);
    },
  });
  mount(game);
  game.send(hello);
  game.send(hello);
  return seen;
};

describe("the bridge and the hello's `controller` (ADR-022)", () => {
  it("passes the name on once, with the capabilities", () => {
    expect(
      told({ ...HELLO, capabilities: ["turbo"], controller: "vertical" }),
    ).toEqual([[["turbo"], "vertical"]]);
    expect(told({ ...HELLO, controller: "side-2" })).toEqual([[[], "side-2"]]);
  });

  it("passes no name for a hello without one", () => {
    expect(told(HELLO)).toEqual([[[], undefined]]);
  });

  it("sends the game nothing for it", () => {
    const game = createFakeGame({});
    mount(game);
    game.send({ ...HELLO, controller: "vertical" });
    expect(game.posted).toEqual([]);
  });
});

describe("the hello's `multiBet` (ADR-023)", () => {
  const OFFER = { unit: "balls", counts: [1, 2, 5, 10] };

  it("accepts a unit name and 2 to 6 ascending counts, alone or beside the rest", () => {
    for (const hello of [
      { ...HELLO, multiBet: OFFER },
      { ...HELLO, multiBet: { unit: "side-2", counts: [2, 100] } },
      {
        ...HELLO,
        capabilities: ["overlap"],
        controller: "vertical",
        multiBet: OFFER,
      },
    ]) {
      expect(parseGameMessage(hello)).toEqual({
        kind: "hello",
        message: hello,
      });
    }
  });

  it.each([
    ["a missing unit", { counts: [1, 2] }],
    ["a missing list", { unit: "balls" }],
    ["an extra field", { ...OFFER, total: "50.00" }],
    ["a unit that is not a name", { unit: "Free bonus", counts: [1, 2] }],
    ["one count", { unit: "balls", counts: [1] }],
    ["seven counts", { unit: "balls", counts: [1, 2, 3, 4, 5, 6, 7] }],
    ["a count of 0", { unit: "balls", counts: [0, 1] }],
    ["a count above 100", { unit: "balls", counts: [1, 101] }],
    ["a count that is not whole", { unit: "balls", counts: [1, 2.5] }],
    ["a count as text", { unit: "balls", counts: [1, "2"] }],
    ["counts that do not ascend", { unit: "balls", counts: [2, 1] }],
    ["a repeated count", { unit: "balls", counts: [1, 1] }],
    ["a list that is not one", { unit: "balls", counts: "1,2" }],
    ["text", "balls"],
    ["null", null],
  ])("ignores a hello whose multiBet has %s", (_name, multiBet) => {
    expect(parseGameMessage({ ...HELLO, multiBet }).kind).toBe("ignored");
  });

  it("passes the offer to the Wrapper with the capabilities, and sends the game nothing for it", () => {
    const seen: unknown[] = [];
    const game = createFakeGame({
      onCapabilities: (capabilities, asks) => {
        seen.push([capabilities, asks]);
      },
    });
    mount(game);
    game.send({ ...HELLO, capabilities: ["overlap"], multiBet: OFFER });
    expect(seen).toEqual([[["overlap"], { multiBet: OFFER }]]);
    expect(
      game.posted.filter(
        ({ message }) => (message as { type?: unknown }).type !== "rounds",
      ),
    ).toEqual([]);
  });
});
