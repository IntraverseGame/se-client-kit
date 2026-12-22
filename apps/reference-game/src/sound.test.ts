// The game's sound (the `sound` capability): the message parses closed, a
// `sound` completes the handshake and a missing one leaves the game muted
// (still taking a late one); the game plays its own cues, only while audible,
// stops what is in flight on mute, never replays a cue it dropped, and stays
// silent under autoplay blocking, failing audio, or no Web Audio. The player
// alone is sound-player.test.ts's.

import { describe, expect, it } from "vitest";

import { fakeContext } from "./fixtures/audio.ts";
import { CASH_OR_CRASH } from "./fixtures/cash-or-crash.ts";
import { fakeParent, PARENT_ORIGIN } from "./fixtures/parent.ts";
import {
  SNAPSHOTS,
  snapshotMessage,
  withFields,
} from "./fixtures/snapshots.ts";
import type { GameTimers } from "./inset.ts";
import { mountGame } from "./mount.ts";
import { helloMessage, parseWrapperMessage, SCHEMA } from "./protocol.ts";
import type { AudioContextFactory } from "./sound.ts";

const sound = (on: unknown): unknown => ({
  schema: SCHEMA,
  type: "sound",
  on,
});

describe("the sound message", () => {
  it("takes a boolean on and nothing else", () => {
    for (const on of [true, false]) {
      expect(parseWrapperMessage(sound(on))).toEqual(sound(on));
    }
    for (const on of ["true", 1, 0, null, undefined]) {
      expect(parseWrapperMessage(sound(on))).toBeUndefined();
    }
    expect(
      parseWrapperMessage({ schema: SCHEMA, type: "sound", enabled: true }),
    ).toBeUndefined();
    expect(
      parseWrapperMessage({ ...(sound(true) as object), volume: 1 }),
    ).toBeUndefined();
    expect(
      parseWrapperMessage({ schema: SCHEMA, type: "sound" }),
    ).toBeUndefined();
    expect(
      parseWrapperMessage({ ...(sound(true) as object), schema: "other/1" }),
    ).toBeUndefined();
  });
});

type Timer = { readonly callback: () => void };

const mounted = (audio?: AudioContextFactory) => {
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  const parent = fakeParent();
  const pending: Timer[] = [];
  const timers: GameTimers = {
    setTimeout: callback => {
      const timer = { callback };
      pending.push(timer);
      return timer;
    },
    clearTimeout: handle => {
      const at = pending.indexOf(handle as Timer);
      if (at !== -1) pending.splice(at, 1);
    },
  };
  const game = mountGame({
    doc: document,
    host,
    parent: parent.window,
    parentOrigin: PARENT_ORIGIN,
    listen: parent.listen,
    timers,
    ...(audio === undefined ? {} : { audio }),
  });
  return { parent, game, pending };
};

describe("the handshake", () => {
  it("falls back to a muted game when no sound comes, and takes a late one", () => {
    const { context, tones } = fakeContext();
    const { parent, pending } = mounted(() => context);
    pending[0]?.callback();
    expect(parent.posted.map(({ message }) => message)).toEqual([
      helloMessage(),
      helloMessage(false),
    ]);
    parent.send(snapshotMessage(SNAPSHOTS.won));
    // Muted: the result found no sound.
    expect(tones).toHaveLength(0);
    parent.send(sound(true));
    parent.send(
      snapshotMessage(withFields(SNAPSHOTS.lost, { roundId: "round-2" })),
    );
    expect(tones.length).toBeGreaterThan(0);
    expect(parent.posted).toHaveLength(2);
  });

  it("ignores a sound from another origin or window", () => {
    const { context, tones } = fakeContext();
    const { parent } = mounted(() => context);
    parent.send(sound(true), { origin: "https://evil.example.test" });
    parent.send(sound(true), { source: {} });
    parent.send(snapshotMessage(SNAPSHOTS.won));
    expect(tones).toHaveLength(0);
  });
});

describe("the cues", () => {
  it("plays a result once, only while audible", () => {
    const { context, tones } = fakeContext();
    const { parent } = mounted(() => context);
    parent.send(sound(true));
    parent.send(snapshotMessage(SNAPSHOTS.won));
    const first = tones.length;
    expect(first).toBeGreaterThan(0);
    parent.send(snapshotMessage(SNAPSHOTS.won));
    expect(tones).toHaveLength(first);
  });

  it("drops a cue that comes while muted and plays nothing old on resume", () => {
    const { context, tones } = fakeContext();
    const { parent } = mounted(() => context);
    parent.send(sound(true));
    parent.send(sound(false));
    parent.send(snapshotMessage(SNAPSHOTS.lost));
    parent.send(sound(true));
    expect(tones).toHaveLength(0);
  });

  it("stops tones in flight, and suspends, when it goes muted", () => {
    const { context, tones, calls } = fakeContext();
    const { parent } = mounted(() => context);
    parent.send(sound(true));
    parent.send(snapshotMessage(SNAPSHOTS.won));
    expect(tones.length).toBeGreaterThan(0);
    expect(tones.filter(tone => tone.started)).toEqual(tones);
    expect(tones.some(tone => tone.stopped)).toBe(false);
    parent.send(sound(false));
    expect(tones.every(tone => tone.stopped)).toBe(true);
    expect(calls).toContain("suspend");
  });

  it("does not play while the browser keeps the context suspended", async () => {
    const { context, tones, calls } = fakeContext("suspended");
    // A browser that does not let the frame start audio: resume never settles.
    context.resume = () => {
      calls.push("resume");
      return new Promise<void>(() => {});
    };
    const { parent } = mounted(() => context);
    parent.send(sound(true));
    parent.send(snapshotMessage(SNAPSHOTS.won));
    await Promise.resolve();
    await Promise.resolve();
    expect(tones).toHaveLength(0);
    expect(calls).toContain("resume");
  });

  it("requests browser audio activation on input in its own document", () => {
    const { context, calls } = fakeContext("suspended");
    const { parent } = mounted(() => context);
    parent.send(sound(true));
    // `sound(true)` resumed already: only the gesture's own call counts.
    calls.length = 0;
    document.dispatchEvent(new Event("pointerdown"));
    expect(calls).toEqual(["resume"]);
  });

  it("still shows the result without Web Audio or with a failing context factory", () => {
    for (const audio of [
      undefined,
      () => {
        throw new Error("no audio");
      },
    ]) {
      const { parent } = mounted(audio);
      parent.send(sound(true));
      parent.send(snapshotMessage(SNAPSHOTS.won));
      expect(document.querySelector("h1")?.textContent).toBe("×1.94");
    }
  });

  it("is silent after it is closed", () => {
    const { context, tones, calls } = fakeContext();
    const { parent, game } = mounted(() => context);
    parent.send(sound(true));
    game.close();
    const after = [...calls];
    parent.send(sound(true));
    parent.send(snapshotMessage(SNAPSHOTS.won));
    document.dispatchEvent(new Event("pointerdown"));
    expect(tones).toHaveLength(0);
    expect(calls).toEqual(after);
  });
});

describe("a pick", () => {
  it("cues through game.pick() and game.pickTile(), only while audible", () => {
    const { context, tones } = fakeContext();
    const { parent, game } = mounted(() => context);
    parent.send(snapshotMessage(SNAPSHOTS.active));
    game.pick("heads");
    // Muted: nothing, and the cue is not kept.
    expect(tones).toHaveLength(0);
    parent.send(sound(true));
    expect(tones).toHaveLength(0);

    const coin = fakeContext();
    const flip = mounted(() => coin.context);
    flip.parent.send(sound(true));
    flip.parent.send(snapshotMessage(SNAPSHOTS.active));
    flip.game.pick("tails");
    expect(coin.tones).toHaveLength(1);

    const tiles = fakeContext();
    const board = mounted(() => tiles.context);
    board.parent.send(sound(true));
    board.parent.send(snapshotMessage(CASH_OR_CRASH.active));
    board.game.pickTile(1, 0);
    expect(tiles.tones).toHaveLength(1);
  });
});

describe("the page's data-sound", () => {
  it("starts false and follows each sound message", () => {
    mounted();
    const root = document.documentElement;
    expect(root.dataset["sound"]).toBe("false");
    const { parent } = mounted();
    parent.send(sound(true));
    expect(root.dataset["sound"]).toBe("true");
    parent.send(sound(false));
    expect(root.dataset["sound"]).toBe("false");
  });

  it("stays false when the fallback fires and follows a late sound", () => {
    const { parent, pending } = mounted();
    pending[0]?.callback();
    expect(document.documentElement.dataset["sound"]).toBe("false");
    parent.send(sound(true));
    expect(document.documentElement.dataset["sound"]).toBe("true");
  });
});
