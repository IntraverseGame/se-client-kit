// The player's play settings of the `turbo` capability (RFC-010, W-38): what
// the `settings` message carries to a game that declared `turbo`. A hint the
// game honours in its own animations only.

/**
 * The player's play settings, as the `settings` message carries them: turbo on
 * or off. A hint the game honours in its own animations, never a change to a
 * round, a check, or autoplay's pace.
 */
export type PlaySettings = {
  readonly turbo: boolean;
};

/** The settings before the player changes any: turbo off. */
export const DEFAULT_PLAY_SETTINGS: PlaySettings = Object.freeze({
  turbo: false,
});
