// Optional settings messages sent only after the game opts in: `settings`
// for `turbo`, and `sound` for effective audibility. Neither carries round
// or session data. The bridge sends initial values after layout, then
// forwards changes without repeating the previous value.

import {
  CONTROLLER_SCHEMA,
  type GameCapability,
  type SettingsMessage,
  type SoundMessage,
} from "./controller-protocol.ts";
import { DEFAULT_PLAY_SETTINGS, type PlaySettings } from "./play-settings.ts";

export type SettingsSender = {
  /** After a compatible `hello`: sends the first settings to a `turbo` game. */
  readonly acknowledge: (
    capabilities: readonly GameCapability[],
    settings: (() => PlaySettings) | undefined,
  ) => void;
  /** Later settings: sent only when acknowledged and changed. */
  readonly send: (settings: PlaySettings) => void;
};

/** A fresh message of well-formed settings, or `undefined` not to send. */
const messageOf = (value: PlaySettings): SettingsMessage | undefined =>
  typeof value.turbo === "boolean"
    ? Object.freeze({
        schema: CONTROLLER_SCHEMA,
        type: "settings",
        turbo: value.turbo,
      })
    : undefined;

export const createSettingsSender = (
  post: (message: SettingsMessage) => void,
  ready: () => boolean,
): SettingsSender => {
  let turbo = false;
  let sent: SettingsMessage | undefined;
  const sendNow = (message: SettingsMessage | undefined): void => {
    if (!turbo || !ready() || message === undefined) return;
    if (sent?.turbo === message.turbo) return;
    sent = message;
    post(message);
  };
  return Object.freeze({
    acknowledge: (capabilities, settings): void => {
      if (!capabilities.includes("turbo")) return;
      turbo = true;
      sendNow(
        messageOf(settings?.() ?? DEFAULT_PLAY_SETTINGS) ??
          messageOf(DEFAULT_PLAY_SETTINGS),
      );
    },
    send: (settings: PlaySettings): void => {
      sendNow(messageOf(settings));
    },
  });
};

/** The sender of the `sound` message (ADR-020). */
export type SoundSender = {
  /** After a compatible `hello`: sends the first `sound` to a capable game. */
  readonly acknowledge: (
    capabilities: readonly GameCapability[],
    enabled: (() => boolean) | undefined,
  ) => void;
  /** A change: sent only when capable, ready, and different from the last. */
  readonly send: (on: boolean) => void;
  /** An answer to a game's request: always sent, even with the same value. */
  readonly answer: (on: boolean) => void;
};

/** Separate from `settings` so a turbo-only game's closed schema stays valid. */
export const createSoundSender = (
  post: (message: SoundMessage) => void,
  ready: () => boolean,
): SoundSender => {
  let capable = false;
  let sent: boolean | undefined;
  const post1 = (on: boolean): void => {
    sent = on;
    post(Object.freeze({ schema: CONTROLLER_SCHEMA, type: "sound", on }));
  };
  const allowed = (on: unknown): on is boolean =>
    capable && ready() && typeof on === "boolean";
  const send = (on: boolean): void => {
    if (allowed(on) && sent !== on) post1(on);
  };
  const answer = (on: boolean): void => {
    if (allowed(on)) post1(on);
  };
  return Object.freeze({
    acknowledge: (
      capabilities: readonly GameCapability[],
      enabled: (() => boolean) | undefined,
    ): void => {
      if (!capabilities.includes("sound")) return;
      capable = true;
      let initial = false;
      try {
        initial = enabled?.() === true;
      } catch {
        // A source that throws mutes the game.
      }
      send(initial);
    },
    send,
    answer,
  });
};
