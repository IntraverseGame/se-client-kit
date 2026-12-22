// Puts the game on a page: the controller (game.ts) and the page (render.ts),
// joined, and the game's own sound (sound.ts) when the browser has Web Audio.
// Everything from the browser is passed in, so the component tests run it in
// jsdom with a fake parent window; without `audio` the game is silent. The
// game's own Sound button asks the Wrapper (ADR-020) and follows only the
// `sound` it receives; after the fallback, with no Wrapper control, it is the
// game's own control.

import { createGame, type Game, type GameOptions } from "./game.ts";
import { soundMessage } from "./protocol.ts";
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
  // The sound the game plays with, and whether the Wrapper's `sound` controls it.
  let on = false;
  let asks = false;
  const apply = (next: boolean): void => {
    on = next;
    page.sound(next);
    sound.enabled(next);
  };
  const { parent, parentOrigin } = options;
  page.onSoundPress(() => {
    if (!asks) {
      apply(!on);
      return;
    }
    if (parent !== undefined && parentOrigin !== undefined) {
      parent.postMessage(soundMessage(!on), parentOrigin);
    }
  });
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
    onSound: (next: boolean, fromWrapper: boolean): void => {
      asks = fromWrapper;
      apply(next);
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
