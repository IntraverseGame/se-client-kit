// The reference game as a game that declares fewer capabilities (W-38): its
// `hello` reaches the Wrapper without the dropped ones in `capabilities`. With
// no `reveal`, the tests of a book round's result from its start's answer
// (W-86) still see the bar show it at once, as it does for such a game (W-101
// holds it only for a game that reveals); with no `overlap`, a game that
// reveals plays one round at a time, so the bar waits for the read (ADR-019).
// The game's own code is unchanged: an init script, run in the game's frame
// before its code, puts a stand-in for `window.parent` whose `postMessage`
// drops those capabilities and passes everything else on.

import type { BrowserContext } from "@playwright/test";

import { GAME_ORIGIN } from "./origins.ts";

/** Runs in every frame; acts only in the game's, before the game's code. */
const dropCapabilities = ({
  gameOrigin,
  dropped,
}: {
  readonly gameOrigin: string;
  readonly dropped: readonly string[];
}): void => {
  if (location.origin !== gameOrigin || window.parent === window) return;
  const real = window.parent;
  const stand = {
    postMessage: (message: unknown, targetOrigin: string): void => {
      const record = message as { type?: unknown; capabilities?: unknown };
      const shown =
        record.type === "hello" && Array.isArray(record.capabilities)
          ? {
              ...record,
              capabilities: record.capabilities.filter(
                (capability: unknown) =>
                  typeof capability !== "string" ||
                  !dropped.includes(capability),
              ),
            }
          : message;
      real.postMessage(shown, targetOrigin);
    },
  };
  Object.defineProperty(window, "parent", { get: () => stand });
};

/** Every page of `context` frames the reference game without `dropped`. */
export const gameWithout = async (
  context: BrowserContext,
  dropped: readonly string[],
): Promise<void> => {
  await context.addInitScript(dropCapabilities, {
    gameOrigin: GAME_ORIGIN,
    dropped,
  });
};

/** Every page of `context` frames the reference game without `reveal`. */
export const gameWithoutReveal = async (
  context: BrowserContext,
): Promise<void> => {
  await gameWithout(context, ["reveal"]);
};
