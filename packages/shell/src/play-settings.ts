// The player's play settings of the `turbo` capability (RFC-010, W-38): what
// the `settings` message carries to a game that declared `turbo`. A hint the
// game honours in its own animations only.

import type { PlaySettings } from "@intraverse/se-client-game-sdk-ts";

export type { PlaySettings };

/** The settings before the player changes any: turbo off. */
export const DEFAULT_PLAY_SETTINGS: PlaySettings = Object.freeze({
  turbo: false,
});
