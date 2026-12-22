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

/**
 * The player's turbo switch as the bar's button shows and sets it (RFC-010):
 * only for a game whose accepted `hello` declared `turbo`. Kept in memory
 * only.
 */
export type SettingsView = {
  readonly current: () => PlaySettings;
  readonly setTurbo: (on: boolean) => void;
};

export type PlaySettingsStore = {
  readonly current: () => PlaySettings;
  /** The game's accepted `hello` declared `turbo`, or not. */
  readonly capable: (turbo: boolean) => void;
  /** The bar's view, only while the game declared `turbo`. */
  readonly view: () => SettingsView | undefined;
  /** Called with every change, for the game's `settings`. */
  readonly onChange: (listener: (settings: PlaySettings) => void) => void;
};

export const createPlaySettings = (
  /** The bar shows what changed. */
  changed: () => void,
): PlaySettingsStore => {
  let settings: PlaySettings = DEFAULT_PLAY_SETTINGS;
  let turboGame = false;
  const listeners: ((settings: PlaySettings) => void)[] = [];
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
    onChange: (listener: (next: PlaySettings) => void): void => {
      listeners.push(listener);
    },
  });
};

/**
 * The player's Sound switch as the menu shows and sets it (ADR-020): only for a
 * game whose accepted `hello` declared `sound`.
 */
export type SoundView = {
  /** The player's choice, not whether the game may sound now. */
  readonly enabled: () => boolean;
  /** Flips the player's choice; answers the new choice. */
  readonly toggle: () => boolean;
};

/**
 * The `sound` capability's state (ADR-020): the player's choice, on at every
 * page load and kept in memory only (W-11, W-12), and whether the page is
 * visible. The game may sound while both hold.
 */
export type GameSound = {
  /** Whether the game may sound now: the choice and the page visible. */
  readonly audible: () => boolean;
  /** The menu's switch, only while the game declared `sound`. */
  readonly view: () => SoundView | undefined;
  /** The game's accepted `hello` declared `sound`, or not. */
  readonly capable: (sound: boolean) => void;
  /** The page became visible or hidden. */
  readonly visible: (visible: boolean) => void;
  /** A request of the game's own button: sets the choice, answers `audible`. */
  readonly request: (on: boolean) => boolean;
  /** Where each change of `audible` goes: the mounted game's `sound`. */
  readonly connect: (listener: (on: boolean) => void) => void;
};

export const createGameSound = (
  /** The menu shows a choice the game's request changed. */
  changed: () => void,
): GameSound => {
  let capable = false;
  let on = true;
  let visible = true;
  let send: ((on: boolean) => void) | undefined;
  const audible = (): boolean => on && visible;
  const publish = (): void => {
    if (capable) send?.(audible());
  };
  const view: SoundView = Object.freeze({
    enabled: (): boolean => on,
    toggle: (): boolean => {
      on = !on;
      publish();
      return on;
    },
  });
  return Object.freeze({
    audible,
    view: (): SoundView | undefined => (capable ? view : undefined),
    capable: (sound: boolean): void => {
      capable = sound;
    },
    visible: (next: boolean): void => {
      if (next === visible) return;
      visible = next;
      publish();
    },
    // The caller answers the game itself, so no change is published here;
    // the menu is told, so an open switch shows the new choice.
    request: (next: boolean): boolean => {
      if (next !== on) {
        on = next;
        changed();
      }
      return audible();
    },
    connect: (listener: (next: boolean) => void): void => {
      send = listener;
    },
  });
};
