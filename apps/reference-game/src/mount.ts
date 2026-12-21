// Puts the game on a page: the controller (game.ts) and the page (render.ts),
// joined, and the game's own sound (sound.ts) when the browser has Web Audio.
// Everything from the browser is passed in, so the component tests run it in
// jsdom with a fake parent window; without `audio` the game is silent.

import { createGame, type Game, type GameOptions } from "./game.ts";
import { createPage } from "./render.ts";
import { type AudioContextFactory, createSound } from "./sound.ts";

/** What `mountGame` needs from the browser. */
export type MountOptions = Omit<GameOptions, "onView" | "onSound" | "onCue"> & {
  readonly doc: Document;
  readonly host: HTMLElement;
  /** Makes the Web Audio context; none, or `undefined` from it: no sound. */
  readonly audio?: AudioContextFactory;
};

/** The real gestures that let a browser start audio in the game's frame. */
const GESTURES = ["pointerdown", "keydown", "touchend"] as const;

/** Mounts the game into `options.host`; its `close` also closes its sound. */
export const mountGame = (options: MountOptions): Game => {
  const page = createPage(options.doc, options.host);
  const sound = createSound(options.audio);
  const activate = (): void => {
    sound.activate();
  };
  for (const gesture of GESTURES) {
    options.doc.addEventListener(gesture, activate, { capture: true });
  }
  const game = createGame({
    parent: options.parent,
    parentOrigin: options.parentOrigin,
    listen: options.listen,
    onView: page.show,
    onLayout: page.layout,
    onSettings: page.settings,
    onSound: (on: boolean): void => {
      page.sound(on);
      sound.enabled(on);
    },
    onCue: sound.cue,
    ...(options.timers === undefined ? {} : { timers: options.timers }),
  });
  page.onCall(game.pick);
  page.onTile(game.pickTile);
  return Object.freeze({
    ...game,
    close: (): void => {
      for (const gesture of GESTURES) {
        options.doc.removeEventListener(gesture, activate, { capture: true });
      }
      sound.close();
      game.close();
    },
  });
};
