// The `sound` capability (W-38): the `hello` may declare `sound`, and the
// bridge sends a game that declared it the `sound` message: right after the
// `snapshot`, `layout`, and `settings` due and before `rounds`, then on every
// change, never twice with one value, never to a game without the capability,
// and never to an incompatible or closed bridge (ADR-020). The same message
// from a game that declared `sound` is a request: the bridge hands it to
// `onSoundRequest`; the answer (`answerSound`) is always sent.

import { describe, expect, it, vi } from "vitest";

import { CONTROLLER_SCHEMA } from "./controller-protocol.ts";
import {
  createFakeGame,
  GAME_ORIGIN,
  HELLO,
  mount,
} from "./fixtures/fake-game.ts";
import { snapshot } from "./fixtures/vectors.ts";
import { parseGameMessage } from "./game-message.ts";

const SOUND_HELLO = Object.freeze({ ...HELLO, capabilities: ["sound"] });
const ALL_HELLO = Object.freeze({
  ...HELLO,
  capabilities: ["inset", "turbo", "overlap", "sound"],
});

const sound = (on: boolean): unknown => ({
  schema: CONTROLLER_SCHEMA,
  type: "sound",
  on,
});

const messages = (
  posted: readonly { readonly message: unknown }[],
): unknown[] => posted.map(({ message }) => message);

const types = (posted: readonly { readonly message: unknown }[]): unknown[] =>
  posted.map(({ message }) => (message as { readonly type: unknown }).type);

describe("the sound capability in the hello (W-38)", () => {
  it("accepts sound alone or beside the others, and ignores a repeat or miscase", () => {
    for (const capabilities of [
      ["sound"],
      ["inset", "turbo", "sound"],
      ["sound", "reveal", "overlap"],
    ]) {
      const hello = { ...HELLO, capabilities };
      expect(parseGameMessage(hello)).toEqual({
        kind: "hello",
        message: hello,
      });
    }
    for (const capabilities of [["sound", "sound"], ["Sound"], ["audio"]]) {
      expect(parseGameMessage({ ...HELLO, capabilities }).kind).toBe("ignored");
    }
  });
});

describe("the sound message (W-38)", () => {
  it("goes after the snapshot, layout, and settings and before rounds", () => {
    const game = createFakeGame({
      insetBottom: () => 40,
      soundEnabled: () => true,
    });
    const bridge = mount(game);
    bridge.sendSnapshot(snapshot("idle"));
    game.send(ALL_HELLO);
    expect(types(game.posted)).toEqual([
      "snapshot",
      "layout",
      "settings",
      "sound",
      "rounds",
    ]);
    expect(game.posted[3]).toEqual({
      message: sound(true),
      targetOrigin: GAME_ORIGIN,
    });
  });

  it("has exactly its three fields", () => {
    const game = createFakeGame({ soundEnabled: () => true });
    mount(game);
    game.send(SOUND_HELLO);
    const [message] = messages(game.posted);
    expect(Object.keys(message as object).toSorted()).toEqual([
      "on",
      "schema",
      "type",
    ]);
  });

  it("starts muted with no source, or one that is not a boolean or throws", () => {
    const sources: (() => boolean)[] = [
      () => "yes" as unknown as boolean,
      () => 1 as unknown as boolean,
      () => {
        throw new Error("no");
      },
    ];
    const none = createFakeGame();
    mount(none);
    none.send(SOUND_HELLO);
    expect(messages(none.posted)).toEqual([sound(false)]);
    for (const soundEnabled of sources) {
      const game = createFakeGame({ soundEnabled });
      mount(game);
      game.send(SOUND_HELLO);
      expect(messages(game.posted)).toEqual([sound(false)]);
    }
  });

  it("sends a change only, after the hello, and drops a malformed value", () => {
    const game = createFakeGame();
    const bridge = mount(game);
    bridge.sound(true);
    expect(game.posted).toEqual([]);
    game.send(SOUND_HELLO);
    bridge.sound(false);
    bridge.sound(true);
    bridge.sound(true);
    for (const bad of ["yes", 1, undefined, null]) {
      bridge.sound(bad as unknown as boolean);
    }
    bridge.sound(false);
    expect(messages(game.posted)).toEqual([
      sound(false),
      sound(true),
      sound(false),
    ]);
  });

  it("never sends sound to a game that did not declare it", () => {
    for (const hello of [HELLO, { ...HELLO, capabilities: ["turbo"] }]) {
      const game = createFakeGame({ soundEnabled: () => true });
      const bridge = mount(game);
      game.send(hello);
      bridge.sound(false);
      bridge.sound(true);
      expect(types(game.posted)).not.toContain("sound");
    }
  });

  it("sends nothing to an incompatible or closed bridge", () => {
    const game = createFakeGame({ soundEnabled: () => true });
    const bridge = mount(game);
    game.send({ ...SOUND_HELLO, statuses: ["idle"] });
    bridge.sound(false);
    expect(game.posted).toEqual([]);
    const late = createFakeGame({ soundEnabled: () => true });
    const other = mount(late);
    other.sendSnapshot(snapshot("idle"));
    late.send({ ...SOUND_HELLO, presentations: ["playback"] });
    other.sound(false);
    expect(late.posted).toEqual([]);
    const closed = createFakeGame();
    const third = mount(closed);
    closed.send(SOUND_HELLO);
    third.close();
    third.sound(true);
    expect(messages(closed.posted)).toEqual([sound(false)]);
  });
});

describe("the sound request from the game (ADR-020)", () => {
  it("reaches onSoundRequest only from a game that declared sound", () => {
    const onSoundRequest = vi.fn<(on: boolean) => void>();
    const game = createFakeGame({ onSoundRequest });
    mount(game);
    game.send(sound(true));
    game.send(HELLO);
    game.send(sound(true));
    expect(onSoundRequest).not.toHaveBeenCalled();
    const capable = createFakeGame({ onSoundRequest });
    mount(capable);
    capable.send({ ...HELLO, capabilities: ["turbo"] });
    capable.send(sound(true));
    expect(onSoundRequest).not.toHaveBeenCalled();
    const sound1 = createFakeGame({ onSoundRequest });
    mount(sound1);
    sound1.send(sound(true));
    sound1.send(SOUND_HELLO);
    sound1.send(sound(true));
    sound1.send(sound(false));
    expect(onSoundRequest.mock.calls).toEqual([[true], [false]]);
  });

  it("ignores a malformed or extended request and a foreign sender", () => {
    const onSoundRequest = vi.fn<(on: boolean) => void>();
    const game = createFakeGame({ onSoundRequest });
    mount(game);
    game.send(SOUND_HELLO);
    const base = { schema: CONTROLLER_SCHEMA, type: "sound" };
    for (const data of [
      { ...base },
      { ...base, enabled: true },
      { ...base, on: "true" },
      { ...base, on: 1 },
      { ...base, on: true, extra: 1 },
      { schema: "se.controller/2", type: "sound", on: true },
      { type: "sound", on: true },
    ]) {
      game.send(data);
    }
    game.send(sound(true), { origin: "https://evil.example.com" });
    game.send(sound(true), { source: {} });
    expect(onSoundRequest).not.toHaveBeenCalled();
  });

  it("survives a request callback that throws, and works without one", () => {
    const game = createFakeGame({
      onSoundRequest: () => {
        throw new Error("no");
      },
    });
    mount(game);
    game.send(SOUND_HELLO);
    expect(() => game.send(sound(true))).not.toThrow();
    const bare = createFakeGame();
    mount(bare);
    bare.send(SOUND_HELLO);
    expect(() => bare.send(sound(true))).not.toThrow();
  });
});

describe("answerSound (ADR-020)", () => {
  it("always sends, even the value last sent, and keeps change-only after", () => {
    const game = createFakeGame();
    const bridge = mount(game);
    game.send(SOUND_HELLO);
    bridge.answerSound(false);
    bridge.answerSound(false);
    bridge.sound(false);
    bridge.answerSound(true);
    bridge.sound(true);
    bridge.sound(false);
    expect(messages(game.posted)).toEqual([
      sound(false),
      sound(false),
      sound(false),
      sound(true),
      sound(false),
    ]);
  });

  it("sends nothing before the hello, without the capability, or after close", () => {
    const early = createFakeGame();
    const first = mount(early);
    first.answerSound(true);
    expect(early.posted).toEqual([]);
    const plain = createFakeGame();
    const second = mount(plain);
    plain.send(HELLO);
    second.answerSound(true);
    expect(plain.posted).toEqual([]);
    const closed = createFakeGame();
    const third = mount(closed);
    closed.send(SOUND_HELLO);
    third.close();
    third.answerSound(true);
    expect(messages(closed.posted)).toEqual([sound(false)]);
    const bad = createFakeGame();
    const fourth = mount(bad);
    bad.send(SOUND_HELLO);
    fourth.answerSound("yes" as unknown as boolean);
    expect(messages(bad.posted)).toEqual([sound(false)]);
  });
});
