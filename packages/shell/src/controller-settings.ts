// The `settings` message of the `turbo` capability (RFC-010, W-38): sent only
// to a game whose accepted `hello` declared `turbo`, first right after that
// `hello` (after the `snapshot` and the `layout` due then), then whenever the
// player's turbo switch changes; never twice with one value. It carries the
// switch only, and nothing else of the session.

import {
  CONTROLLER_SCHEMA,
  type GameCapability,
  type SettingsMessage,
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
