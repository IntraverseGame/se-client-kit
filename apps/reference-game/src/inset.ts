// The game's side of its capabilities (W-38): it declares `inset` (RFC-005),
// `turbo` (RFC-010), and `overlap` (RFC-011) in its `hello`. For `inset` the
// Wrapper gives its frame the whole stage and tells it the band its bar covers
// (`layout`); the game
// keeps its whole interface above that band, and only its background runs
// under it (render.ts). For `turbo` the Wrapper sends the player's turbo
// switch (`settings`), which the game honours in its own motion (turbo.ts).
// For `overlap` the Wrapper sends the depth of its book rounds (`rounds`), once:
// above 1, the game compares `version` within one round only
// (round-versions.ts), and shows each round's result as its copy arrives, one
// round after another, as the Wrapper hands them over.
//
// Compatibility runs one way: a Wrapper that does not know a declared
// capability ignores the whole `hello` and answers nothing. So when `layout`,
// `settings`, or `rounds` has not arrived within `LAYOUT_TIMEOUT_MS`, the game
// says a plain `hello`, once, and plays as a game without the capabilities: a
// band of 0 where no `layout` came, the default settings where no `settings`
// came, and depth 1 where no `rounds` came. A message that arrives later is
// still taken. It never falls back on a missing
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
  /** A `rounds` arrived: the depth of overlapping book rounds. */
  readonly rounds: (depth: number) => void;
  /** A `sound` arrived: whether sound is audible now. */
  readonly sound: (on: boolean) => void;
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
  readonly onRounds?: (depth: number) => void;
  /**
   * Each sound value: from the Wrapper's `sound` (`fromWrapper` true), or the
   * fallback's muted default, after which the game's own button is its
   * control.
   */
  readonly onSound?: (on: boolean, fromWrapper: boolean) => void;
}): Inset => {
  let laidOut = false;
  let set = false;
  let counted = false;
  let sounded = false;
  let fellBack = false;
  options.post(helloMessage());
  let timer: unknown;
  const stop = (): void => {
    if (timer !== undefined) options.timers?.clearTimeout(timer);
    timer = undefined;
  };
  timer = options.timers?.setTimeout(() => {
    timer = undefined;
    if (fellBack || (laidOut && set && counted && sounded)) return;
    fellBack = true;
    // A message it expects did not come: the Wrapper did not take the
    // capable `hello`.
    options.post(helloMessage(false));
    if (!laidOut) options.onLayout(0);
    if (!set) options.onSettings?.(DEFAULT_SETTINGS);
    if (!counted) options.onRounds?.(1);
    // Muted unless the Wrapper says otherwise: a late `sound` is still taken.
    if (!sounded) options.onSound?.(false, false);
  }, LAYOUT_TIMEOUT_MS);
  const answered = (): void => {
    if (laidOut && set && counted && sounded) stop();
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
    rounds: (depth: number): void => {
      counted = true;
      answered();
      options.onRounds?.(depth);
    },
    sound: (on: boolean): void => {
      sounded = true;
      answered();
      options.onSound?.(on, true);
    },
    close: stop,
  });
};
