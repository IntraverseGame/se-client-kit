// The game's side of the `turbo` capability (RFC-010): the player's turbo
// switch, which the Wrapper sends as `settings`, honoured in the game's own
// motion: off keeps the game's timing (150 ms transitions), on makes it
// near-instant (no transition at all). Turbo is a hint only: it changes no
// round, no pick, and nothing the Wrapper checks or holds.

import type { PlaySettings } from "@intraverse/se-client-shell/controller";

/** The length of the game's transitions, in milliseconds, off and on. */
export const MOTION_MS: Readonly<{ off: number; on: number }> = Object.freeze({
  off: 150,
  on: 0,
});

/** The length of the page's transitions under `settings`. */
export const motionMs = (settings: PlaySettings): number =>
  settings.turbo ? MOTION_MS.on : MOTION_MS.off;
