// The player's turbo switch (RFC-010): the bar's Turbo button, offered only
// for a game whose accepted `hello` declared the `turbo` capability, and sent
// to that game as `settings` by the shell's bridge. It is kept in memory only,
// for this page: never stored, logged, or sent anywhere else (W-11, W-12), and
// every page starts with turbo off. It is a hint the game honours in its own
// animations: it changes no round, no check of the shell, no hold of the
// Wrapper, and not autoplay's pace.

import {
  DEFAULT_PLAY_SETTINGS,
  type PlaySettings,
} from "@intraverse/se-client-shell";

import type { SettingsView } from "./view-options.ts";

export type PlaySettingsStore = {
  readonly current: () => PlaySettings;
  /** The game's accepted `hello` declared `turbo`, or not. */
  readonly capable: (turbo: boolean) => void;
  /** The bar's view, only while the game declared `turbo`. */
  readonly view: () => SettingsView | undefined;
  /** Called with every change, for the game's `settings`; answers the stop. */
  readonly onChange: (listener: (settings: PlaySettings) => void) => () => void;
};

export const createPlaySettings = (
  /** The bar shows what changed. */
  changed: () => void,
): PlaySettingsStore => {
  let settings: PlaySettings = DEFAULT_PLAY_SETTINGS;
  let turboGame = false;
  const listeners = new Set<(settings: PlaySettings) => void>();
  const view: SettingsView = Object.freeze({
    current: (): PlaySettings => settings,
    setTurbo: (on: boolean): void => {
      if (on === settings.turbo) return;
      settings = Object.freeze({ turbo: on });
      for (const listener of listeners) listener(settings);
      changed();
    },
  });
  return Object.freeze({
    current: (): PlaySettings => settings,
    capable: (turbo: boolean): void => {
      if (turbo === turboGame) return;
      turboGame = turbo;
      changed();
    },
    view: (): SettingsView | undefined => (turboGame ? view : undefined),
    onChange: (listener: (next: PlaySettings) => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  });
};
