// The `settings` message of the `turbo` capability (RFC-010, W-38): sent only
// to a game whose accepted `hello` declared `turbo`, first right after that
// `hello` (after the `snapshot` and the `layout` due then), then whenever the
// player's turbo switch changes; never twice with one value. It carries the
// switch only, and nothing else of the session.
//
// The `sound` message of the `sound` capability (RFC-012, ADR-020, W-38): sent
// only to a game whose accepted `hello` declared `sound`, first right after
// that `hello` (after the `snapshot`, `layout`, and `settings` due then), then
// on every change of "audible now"; never twice in a row with one value except
// as the answer to the game's own `sound`, which always gets one. Never while
// the game's HUD grant is in effect (W-107). It carries one boolean and
// nothing else of the session.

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

export type SoundSender = {
  /** After the `hello` (or a withdrawn grant): the first `sound`. */
  readonly acknowledge: (
    capabilities: readonly GameCapability[],
    audible: (() => boolean) | undefined,
  ) => void;
  /** A change of "audible now": sent only when acknowledged and changed. */
  readonly send: (on: boolean) => void;
  /** The answer to the game's `sound`: always sent once acknowledged. */
  readonly answer: (on: boolean) => void;
  /** Whether the game declared `sound` and was sent its first. */
  readonly acknowledged: () => boolean;
  /** The last `sound` sent was `on: true`: the game may sound now. */
  readonly on: () => boolean;
};

const soundOf = (on: boolean): SoundMessage =>
  Object.freeze({ schema: CONTROLLER_SCHEMA, type: "sound", on });

export const createSoundSender = (
  post: (message: SoundMessage) => void,
  ready: () => boolean,
): SoundSender => {
  let declared = false;
  let sent: boolean | undefined;
  const sendNow = (on: boolean, always: boolean): void => {
    if (!declared || !ready() || typeof on !== "boolean") return;
    if (!always && sent === on) return;
    sent = on;
    post(soundOf(on));
  };
  return Object.freeze({
    acknowledge: (capabilities, audible): void => {
      if (!capabilities.includes("sound")) return;
      declared = true;
      // The player's choice starts on at every page load (W-38).
      sendNow(audible?.() ?? true, true);
    },
    send: (on: boolean): void => {
      sendNow(on, false);
    },
    answer: (on: boolean): void => {
      sendNow(on, true);
    },
    acknowledged: (): boolean => declared && sent !== undefined,
    on: (): boolean => sent === true,
  });
};
