// RFC-012's `sound` capability (ADR-020, W-38): the `hello` may declare
// `sound`; the bridge sends a game that declared it `sound` right after its
// `hello` (after `snapshot`, `layout`, and `settings`), then on every change,
// never twice in a row with one value except as the answer to the game's own
// `sound`, which always gets one unless the Wrapper refuses it; and never
// while the game's HUD grant is in effect (W-107).

import { describe, expect, it } from "vitest";

import { CONTROLLER_SCHEMA } from "./controller-protocol.ts";
import { createFakeGame, HELLO, mount } from "./fixtures/fake-game.ts";
import { controlsHello, createHudGame, messages } from "./fixtures/fake-hud.ts";
import { snapshot } from "./fixtures/vectors.ts";
import { parseGameMessage } from "./game-message.ts";

const S = CONTROLLER_SCHEMA;
const sound = (on: boolean): unknown => ({ schema: S, type: "sound", on });
const SOUND_HELLO = Object.freeze({
  ...HELLO,
  capabilities: ["inset", "turbo", "sound"],
});

describe("parsing sound (W-38)", () => {
  it("takes exactly schema, type, and a boolean on", () => {
    expect(parseGameMessage(sound(false))).toEqual({
      kind: "sound",
      on: false,
    });
    for (const data of [
      { schema: S, type: "sound", on: "true" },
      { schema: S, type: "sound" },
      { schema: S, type: "sound", on: true, extra: 1 },
    ]) {
      expect(parseGameMessage(data)).toEqual({ kind: "ignored" });
    }
  });

  it("accepts sound in the hello's capabilities", () => {
    expect(parseGameMessage(SOUND_HELLO)).toMatchObject({ kind: "hello" });
  });
});

describe("sending sound (RFC-012)", () => {
  it("goes after the snapshot, layout, and settings, then on a change only", () => {
    const game = createFakeGame({ audible: () => false });
    const bridge = mount(game);
    bridge.sendSnapshot(snapshot("active"));
    game.send(SOUND_HELLO);
    const sent = messages(game);
    expect(sent.slice(1)).toEqual([
      { schema: S, type: "layout", insetBottom: 0 },
      { schema: S, type: "settings", turbo: false },
      sound(false),
    ]);
    expect(sent[0]).toMatchObject({ type: "snapshot" });
    game.posted.length = 0;
    bridge.sound(false);
    bridge.sound(true);
    bridge.sound(true);
    expect(messages(game)).toEqual([sound(true)]);
  });

  it("starts on without the Wrapper's value, and never goes to a game without sound", () => {
    const game = createFakeGame();
    mount(game);
    game.send({ ...HELLO, capabilities: ["sound"] });
    expect(messages(game)).toEqual([sound(true)]);
    const plain = createFakeGame();
    mount(plain).sound(false);
    plain.send(HELLO);
    plain.send(sound(true));
    expect(messages(plain)).toEqual([]);
  });
});

describe("the game's sound button (RFC-012)", () => {
  it("is handed to the Wrapper and always answered, even unchanged", () => {
    const asked: boolean[] = [];
    const game = createFakeGame({
      onSound: on => {
        asked.push(on);
        return on;
      },
    });
    mount(game);
    game.send(SOUND_HELLO);
    game.posted.length = 0;
    game.send(sound(true));
    game.send(sound(false));
    expect(asked).toEqual([true, false]);
    expect(messages(game)).toEqual([sound(true), sound(false)]);
  });

  it("gets no answer when the Wrapper refuses it", () => {
    const game = createFakeGame({ onSound: (): undefined => {} });
    mount(game);
    game.send(SOUND_HELLO);
    game.posted.length = 0;
    game.send(sound(false));
    expect(messages(game)).toEqual([]);
  });
});

describe("sound and the HUD grant (W-107)", () => {
  const HUD_SOUND = ["inset", "reveal", "sound", "controls"];
  const ACK = { schema: S, type: "controlsAck" };

  it("is neither sent nor taken while granted, and resumes on withdrawal", () => {
    const asked: boolean[] = [];
    const game = createHudGame({
      audible: () => false,
      onSound: on => {
        asked.push(on);
        return on;
      },
    });
    const bridge = mount(game);
    game.send(controlsHello(undefined, HUD_SOUND));
    game.send(sound(true));
    game.send(ACK);
    game.send(sound(true));
    bridge.sound(true);
    expect(messages(game)).not.toContainEqual(
      expect.objectContaining({ type: "sound" }),
    );
    expect(asked).toEqual([]);
    game.posted.length = 0;
    // The frame reloads ungranted: this bridge sends nothing more (D6).
    bridge.withdrawGrant();
    bridge.sound(true);
    expect(messages(game)).toEqual([]);
  });

  it("goes to a game whose grant never took effect, from the deadline", () => {
    const game = createHudGame();
    mount(game);
    game.send(controlsHello(undefined, HUD_SOUND));
    game.posted.length = 0;
    game.clock.advance(5000);
    expect(messages(game).at(-1)).toEqual(sound(true));
  });
});
