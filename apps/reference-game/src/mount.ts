// Puts the game on a page: the controller (game.ts) and the page (render.ts),
// joined. Everything from the browser is passed in, so the component tests run
// it in jsdom with the SDK's fake Wrapper.

import { createGame, type Game, type GameOptions } from "./game.ts";
import { createPage } from "./render.ts";

export type MountOptions = Pick<
  GameOptions,
  "connect" | "parentOrigin" | "timers"
> & {
  readonly doc: Document;
  readonly host: HTMLElement;
};

/** Mounts the page at once, and resolves with the game once it connected. */
export const mountGame = async (options: MountOptions): Promise<Game> => {
  const page = createPage(options.doc, options.host);
  const game = await createGame({
    connect: options.connect,
    parentOrigin: options.parentOrigin,
    onView: page.show,
    onLayout: page.layout,
    onSettings: page.settings,
    onHud: page.hud,
    ...(options.timers === undefined ? {} : { timers: options.timers }),
  });
  page.onCall(game.pick);
  page.onTile(game.pickTile);
  page.onHud(game);
  return game;
};
