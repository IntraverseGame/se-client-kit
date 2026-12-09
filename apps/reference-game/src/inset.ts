// The game's side of its capabilities (W-38): it declares `inset` (RFC-005)
// and `turbo` (RFC-010) in its `hello`. For `inset` the Wrapper gives its frame
// the whole stage and tells it the band its bar covers (`layout`); the game
// keeps its whole interface above that band, and only its background runs
// under it (render.ts). For `turbo` the Wrapper sends the player's turbo
// switch (`settings`), which the game honours in its own motion (turbo.ts).
//
// Compatibility runs one way: a Wrapper that does not know a declared
// capability ignores the whole `hello` and answers nothing. So when `layout` or
// `settings` has not arrived within `LAYOUT_TIMEOUT_MS`, the game says a plain
// `hello`, once, and plays as a game without the capabilities: a band of 0
// where no `layout` came, the default settings where no `settings` came. A
// message that arrives later is still taken. It never falls back on a missing
// `snapshot`, which a Wrapper may rightly withhold.

import type { PlaySettings } from "@intraverse/se-client-shell/controller";

import { DEFAULT_SETTINGS, helloMessage } from "./protocol.ts";

/** How long the game waits for `layout` and `settings` after its `hello`. */
export const LAYOUT_TIMEOUT_MS = 2000;

/** The timers the fallback uses; injected, so tests drive time. */
export type GameTimers = {
  readonly setTimeout: (callback: () => void, ms: number) => unknown;
  readonly clearTimeout: (handle: unknown) => void;
};

export type Inset = {
  /** A `layout` arrived: the band the bar covers, in CSS pixels. */
  readonly layout: (insetBottom: number) => void;
  /** A `settings` arrived: the player's play settings. */
  readonly settings: (settings: PlaySettings) => void;
  readonly close: () => void;
};

/**
 * Says the capable `hello` and starts the fallback's timer (none without
 * `timers`); `onLayout` gets each band, and 0 on the fallback without one;
 * `onSettings` gets each settings, and the defaults on the fallback without
 * one.
 */
export const sayHello = (options: {
  readonly post: (message: unknown) => void;
  readonly timers: GameTimers | undefined;
  readonly onLayout: (insetBottom: number) => void;
  readonly onSettings?: (settings: PlaySettings) => void;
}): Inset => {
  let laidOut = false;
  let set = false;
  let fellBack = false;
  options.post(helloMessage());
  let timer: unknown;
  const stop = (): void => {
    if (timer !== undefined) options.timers?.clearTimeout(timer);
    timer = undefined;
  };
  timer = options.timers?.setTimeout(() => {
    timer = undefined;
    if (fellBack || (laidOut && set)) return;
    fellBack = true;
    // A message it expects did not come: the Wrapper did not take the
    // capable `hello`.
    options.post(helloMessage(false));
    if (!laidOut) options.onLayout(0);
    if (!set) options.onSettings?.(DEFAULT_SETTINGS);
  }, LAYOUT_TIMEOUT_MS);
  const answered = (): void => {
    if (laidOut && set) stop();
  };
  return Object.freeze({
    layout: (insetBottom: number): void => {
      laidOut = true;
      answered();
      options.onLayout(insetBottom);
    },
    settings: (settings: PlaySettings): void => {
      set = true;
      answered();
      options.onSettings?.(settings);
    },
    close: stop,
  });
};
