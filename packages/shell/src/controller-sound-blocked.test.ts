// RFC-012's report of a game's audio that stayed blocked: `sound` with
// `blocked` in place of `on`, from a `sound` game only, handed to the Wrapper
// (`onSoundBlocked`); a `true` only while the last `sound` sent said
// `on: true`, and never while the game's HUD grant is in effect (W-107). The
// report is never answered.

import { describe, expect, it } from "vitest";

import { CONTROLLER_SCHEMA } from "./controller-protocol.ts";
import { createFakeGame, HELLO, mount } from "./fixtures/fake-game.ts";
import { controlsHello, createHudGame, messages } from "./fixtures/fake-hud.ts";
import { parseGameMessage } from "./game-message.ts";

const S = CONTROLLER_SCHEMA;
const blocked = (value: boolean): unknown => ({
  schema: S,
  type: "sound",
  blocked: value,
});
const SOUND_HELLO = Object.freeze({ ...HELLO, capabilities: ["sound"] });

describe("parsing the blocked report (RFC-012)", () => {
  it("takes exactly schema, type, and a boolean blocked", () => {
    expect(parseGameMessage(blocked(true))).toEqual({
      kind: "sound-blocked",
      blocked: true,
    });
    for (const data of [
      { schema: S, type: "sound", blocked: "yes" },
      { schema: S, type: "sound", on: false, blocked: true },
      { schema: S, type: "sound", blocked: true, extra: 1 },
    ]) {
      expect(parseGameMessage(data)).toEqual({ kind: "ignored" });
    }
  });
});

/** A mounted game that reports to the Wrapper's `onSoundBlocked`. */
const reporting = (audible = true) => {
  const reports: boolean[] = [];
  const game = createFakeGame({
    audible: () => audible,
    onSoundBlocked: value => {
      reports.push(value);
    },
  });
  const bridge = mount(game);
  return { game, bridge, reports };
};

describe("the blocked report to the Wrapper (RFC-012)", () => {
  it("hands a sound game's reports over, unanswered", () => {
    const { game, reports } = reporting();
    game.send(SOUND_HELLO);
    game.posted.length = 0;
    game.send(blocked(true));
    game.send(blocked(false));
    expect(reports).toEqual([true, false]);
    expect(messages(game)).toEqual([]);
  });

  it("drops a blocked audio while the last sound said off, but not its end", () => {
    const { game, bridge, reports } = reporting(false);
    game.send(SOUND_HELLO);
    game.send(blocked(true));
    game.send(blocked(false));
    bridge.sound(true);
    game.send(blocked(true));
    expect(reports).toEqual([false, true]);
  });

  it("ignores a report before the hello, or from a game without sound", () => {
    const { game, reports } = reporting();
    game.send(blocked(true));
    game.send(HELLO);
    game.send(blocked(true));
    expect(reports).toEqual([]);
  });

  it("ignores a report while the game's grant is in effect (W-107)", () => {
    const reports: boolean[] = [];
    const game = createHudGame({
      onSoundBlocked: value => {
        reports.push(value);
      },
    });
    mount(game);
    game.send(
      controlsHello(undefined, ["inset", "reveal", "sound", "controls"]),
    );
    game.send({ schema: S, type: "controlsAck" });
    expect(game.grants).toEqual(["effective"]);
    game.send(blocked(true));
    expect(reports).toEqual([]);
  });
});
