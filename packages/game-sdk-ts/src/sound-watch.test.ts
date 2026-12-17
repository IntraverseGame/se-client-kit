// The report of a game's audio that stayed blocked (RFC-012): after the
// Wrapper's `sound` says `on: true`, the SDK waits `SOUND_CHECK_MS` (the game
// resumes its context in its `sound` listener), reads the context, and sends
// `sound { blocked: true }` when it is still suspended, then
// `sound { blocked: false }` once it runs; never while granted, never without
// the game's `audio`. Every timer runs on the fake Wrapper's manual clock.

import { describe, expect, it } from "vitest";

import type { AudioOutput, ConnectOptions } from "./client-types.ts";
import { createFakeWrapper } from "./fake-wrapper.ts";
import { HUD_GAME, PLAIN_GAME } from "./fixtures/game.ts";
import { SOUND_CHECK_MS } from "./sound-watch.ts";
import { CONTROLLER_SCHEMA } from "./vocabulary.ts";

const S = CONTROLLER_SCHEMA;
const blocked = (value: boolean): unknown => ({
  schema: S,
  type: "sound",
  blocked: value,
});

type FakeAudio = AudioOutput & {
  state: string;
  /** Sets the state and fires `statechange`, as the browser does. */
  readonly become: (state: string) => void;
  readonly listening: () => number;
};

const fakeAudio = (state = "suspended"): FakeAudio => {
  const listeners = new Set<() => void>();
  const audio: FakeAudio = {
    state,
    addEventListener: (_type, listener) => {
      listeners.add(listener);
    },
    removeEventListener: (_type, listener) => {
      listeners.delete(listener);
    },
    become: next => {
      audio.state = next;
      for (const listener of listeners) listener();
    },
    listening: () => listeners.size,
  };
  return audio;
};

const SOUND_GAME: ConnectOptions = { ...PLAIN_GAME, capabilities: ["sound"] };

/** A connected ungranted `sound` game with `audio`, and its Wrapper. */
const connected = async (audio: FakeAudio, options = SOUND_GAME) => {
  const wrapper = createFakeWrapper({ answer: "silent" });
  const connecting = wrapper.connect({ ...options, audio });
  // The Wrapper's first message settles an ungranted game.
  wrapper.send({ type: "layout", insetBottom: 0 });
  const sdk = await connecting;
  const reports = () =>
    wrapper.received.filter(message => "blocked" in message);
  return { wrapper, sdk, reports };
};

describe("the blocked audio report (RFC-012)", () => {
  it("reports audio still suspended after the check, then its end", async () => {
    const audio = fakeAudio();
    const { wrapper, reports } = await connected(audio);
    wrapper.send({ type: "sound", on: true });
    wrapper.advance(SOUND_CHECK_MS - 1);
    expect(reports()).toEqual([]);
    wrapper.advance(1);
    expect(reports()).toEqual([blocked(true)]);
    audio.become("running");
    expect(reports()).toEqual([blocked(true), blocked(false)]);
  });

  it("reports nothing when the game's resume ran it in time", async () => {
    const audio = fakeAudio();
    const { wrapper, sdk, reports } = await connected(audio);
    // The game resumes its context in its `sound` listener.
    sdk.on("sound", () => {
      audio.become("running");
    });
    wrapper.send({ type: "sound", on: true });
    wrapper.advance(SOUND_CHECK_MS);
    expect(reports()).toEqual([]);
  });

  it("checks only after on: true, and a later sound cancels the check", async () => {
    const audio = fakeAudio();
    const { wrapper, reports } = await connected(audio);
    wrapper.send({ type: "sound", on: false });
    wrapper.advance(SOUND_CHECK_MS);
    wrapper.send({ type: "sound", on: true });
    wrapper.send({ type: "sound", on: false });
    wrapper.advance(SOUND_CHECK_MS);
    expect(reports()).toEqual([]);
  });

  it("sends no end after a new sound, which drops the last report", async () => {
    const audio = fakeAudio();
    const { wrapper, reports } = await connected(audio);
    wrapper.send({ type: "sound", on: true });
    wrapper.advance(SOUND_CHECK_MS);
    wrapper.send({ type: "sound", on: false });
    audio.become("running");
    expect(reports()).toEqual([blocked(true)]);
  });

  it("reports nothing while granted", async () => {
    const audio = fakeAudio();
    const wrapper = createFakeWrapper({ mode: "real" });
    await wrapper.connect({ ...HUD_GAME, audio });
    wrapper.send({ type: "sound", on: true });
    wrapper.advance(SOUND_CHECK_MS);
    expect(wrapper.received.filter(message => "blocked" in message)).toEqual(
      [],
    );
  });

  it("reports nothing for a game that did not declare sound", async () => {
    const audio = fakeAudio();
    const { wrapper, reports } = await connected(audio, PLAIN_GAME);
    wrapper.send({ type: "sound", on: true });
    wrapper.advance(SOUND_CHECK_MS);
    expect(reports()).toEqual([]);
  });

  it("stops listening to the context once closed", async () => {
    const audio = fakeAudio();
    const { sdk } = await connected(audio);
    expect(audio.listening()).toBe(1);
    sdk.close();
    expect(audio.listening()).toBe(0);
  });
});
