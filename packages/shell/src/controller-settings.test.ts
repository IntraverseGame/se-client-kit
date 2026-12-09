// RFC-010's `turbo` capability (W-38): the `hello` may declare `turbo` from the
// closed list, and the bridge sends a game that declared it the `settings`
// message: right after its `hello` is accepted (after the `snapshot` and the
// `layout` due then, if any), then on every change, never to a game without
// the capability, and with exactly its three fields.

import { describe, expect, it } from "vitest";

import { CONTROLLER_SCHEMA } from "./controller-protocol.ts";
import {
  createFakeGame,
  GAME_ORIGIN,
  HELLO,
  mount,
} from "./fixtures/fake-game.ts";
import { snapshot } from "./fixtures/vectors.ts";
import { parseGameMessage } from "./game-message.ts";
import { DEFAULT_PLAY_SETTINGS, type PlaySettings } from "./play-settings.ts";

const TURBO_HELLO = Object.freeze({ ...HELLO, capabilities: ["turbo"] });
const BOTH_HELLO = Object.freeze({
  ...HELLO,
  capabilities: ["inset", "turbo"],
});

const settings = (turbo: boolean): unknown => ({
  schema: CONTROLLER_SCHEMA,
  type: "settings",
  turbo,
});

const messages = (
  posted: readonly { readonly message: unknown }[],
): unknown[] => posted.map(({ message }) => message);

const types = (posted: readonly { readonly message: unknown }[]): unknown[] =>
  posted.map(({ message }) => (message as { readonly type: unknown }).type);

describe("the turbo capability in the hello (RFC-010, W-38)", () => {
  it("accepts turbo alone, or with inset in either order", () => {
    for (const capabilities of [
      ["turbo"],
      ["inset", "turbo"],
      ["turbo", "inset"],
    ]) {
      const hello = { ...HELLO, capabilities };
      expect(parseGameMessage(hello)).toEqual({
        kind: "hello",
        message: hello,
      });
    }
  });

  it("still ignores an unknown, repeated, or miscased capability", () => {
    for (const capabilities of [
      ["turbo", "speed"],
      ["speed"],
      ["Turbo"],
      ["turbo", "turbo"],
      ["inset", "turbo", "inset"],
      ["settings"],
    ]) {
      expect(parseGameMessage({ ...HELLO, capabilities }).kind).toBe("ignored");
    }
  });
});

describe("the settings message (RFC-010, W-38)", () => {
  it("sends the settings right after the hello, after the snapshot and the layout", () => {
    const game = createFakeGame({
      insetBottom: () => 40,
      playSettings: () => ({ turbo: true }),
    });
    const bridge = mount(game);
    bridge.sendSnapshot(snapshot("idle"));
    game.send(BOTH_HELLO);
    expect(types(game.posted)).toEqual(["snapshot", "layout", "settings"]);
    expect(game.posted[2]).toEqual({
      message: settings(true),
      targetOrigin: GAME_ORIGIN,
    });
  });

  it("has exactly its three fields", () => {
    const game = createFakeGame({
      playSettings: () =>
        ({ turbo: true, speed: "quick", extra: "never sent" }) as PlaySettings,
    });
    mount(game);
    game.send(TURBO_HELLO);
    const [message] = messages(game.posted);
    expect(Object.keys(message as object).toSorted()).toEqual([
      "schema",
      "turbo",
      "type",
    ]);
    expect(message).toEqual(settings(true));
  });

  it("sends the default, turbo off, with no settings given and no snapshot due", () => {
    const game = createFakeGame();
    mount(game);
    game.send(TURBO_HELLO);
    expect(messages(game.posted)).toEqual([settings(false)]);
    expect(DEFAULT_PLAY_SETTINGS).toEqual({ turbo: false });
  });

  it("sends a change only, after the hello, and drops a malformed value", () => {
    const game = createFakeGame();
    const bridge = mount(game);
    bridge.settings({ turbo: true });
    expect(game.posted).toEqual([]);
    game.send(TURBO_HELLO);
    bridge.settings({ turbo: false });
    bridge.settings({ turbo: true });
    bridge.settings({ turbo: true });
    for (const bad of [{ turbo: "yes" }, { turbo: 1 }, {}]) {
      bridge.settings(bad as unknown as PlaySettings);
    }
    bridge.settings({ turbo: false });
    expect(messages(game.posted)).toEqual([
      settings(false),
      settings(true),
      settings(false),
    ]);
  });

  it("never sends settings to a game that did not declare turbo", () => {
    for (const hello of [HELLO, { ...HELLO, capabilities: ["inset"] }]) {
      const game = createFakeGame({ playSettings: () => ({ turbo: true }) });
      const bridge = mount(game);
      game.send(hello);
      bridge.settings({ turbo: false });
      expect(types(game.posted)).not.toContain("settings");
    }
  });

  it("sends nothing to an incompatible or closed bridge", () => {
    const game = createFakeGame();
    const bridge = mount(game);
    game.send({ ...TURBO_HELLO, statuses: ["idle"] });
    bridge.settings({ turbo: true });
    expect(game.posted).toEqual([]);
    const late = createFakeGame();
    const other = mount(late);
    other.sendSnapshot(snapshot("idle"));
    late.send({ ...TURBO_HELLO, presentations: ["playback"] });
    expect(late.posted).toEqual([]);
    const closed = createFakeGame();
    const third = mount(closed);
    closed.send(TURBO_HELLO);
    third.close();
    third.settings({ turbo: true });
    expect(messages(closed.posted)).toEqual([settings(false)]);
  });

  it("tells the Wrapper the declared capabilities", () => {
    const seen: unknown[] = [];
    const game = createFakeGame({
      onCapabilities: list => seen.push(list),
    });
    mount(game);
    game.send(BOTH_HELLO);
    expect(seen).toEqual([["inset", "turbo"]]);
  });
});
