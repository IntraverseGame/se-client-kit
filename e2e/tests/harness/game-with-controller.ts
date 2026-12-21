// The reference game as a game that names a controller in its `hello` (W-38,
// W-104). The game's own code is unchanged: an init script, run in
// the game's frame before its code, puts a stand-in for `window.parent` whose
// `postMessage` adds `controller` to a `hello` that declares capabilities (the
// game's fallback, its plain `hello`, never names one) and passes everything
// else on; a test may also add the game's `multiBet` offer and make
// sure `overlap` is among the capabilities. The game takes a message only from its parent, so a message from
// the real parent is given the stand-in as its source before the game's own
// listener sees it: the game hears the Wrapper as it would unwrapped.

import type { BrowserContext } from "@playwright/test";

import { GAME_ORIGIN } from "./origins.ts";

/** Runs in every frame; acts only in the game's, before the game's code. */
const nameController = ({
  gameOrigin,
  controller,
  multiBet,
  overlap,
}: {
  readonly gameOrigin: string;
  readonly controller: string;
  readonly multiBet?: unknown;
  readonly overlap?: boolean;
}): void => {
  if (location.origin !== gameOrigin || window.parent === window) return;
  const real = window.parent;
  const stand = {
    postMessage: (message: unknown, targetOrigin: string): void => {
      const record = message as { type?: unknown; capabilities?: unknown };
      if (record.type !== "hello" || !Array.isArray(record.capabilities)) {
        real.postMessage(message, targetOrigin);
        return;
      }
      const capabilities: unknown[] = record.capabilities;
      real.postMessage(
        {
          ...record,
          controller,
          ...(multiBet === undefined ? {} : { multiBet }),
          ...(overlap === true && !capabilities.includes("overlap")
            ? { capabilities: [...capabilities, "overlap"] }
            : {}),
        },
        targetOrigin,
      );
    },
  };
  Object.defineProperty(window, "parent", { get: () => stand });
  window.addEventListener(
    "message",
    event => {
      if (event.source !== real) return;
      Object.defineProperty(event, "source", { value: stand });
    },
    true,
  );
};

/** What a test adds to the game's `hello` besides the controller's name. */
export type HelloExtras = {
  /** The game's offer of several rounds from one press. */
  readonly multiBet?: {
    readonly unit: string;
    readonly counts: readonly number[];
  };
  /** Declare `overlap` too, whatever the game's own `hello` declares. */
  readonly overlap?: boolean;
};

/**
 * Every page of `context` frames the reference game naming `controller`, and
 * `extras` when given.
 */
export const gameWithController = async (
  context: BrowserContext,
  controller: string,
  extras: HelloExtras = {},
): Promise<void> => {
  await context.addInitScript(nameController, {
    gameOrigin: GAME_ORIGIN,
    controller,
    ...extras,
  });
};
