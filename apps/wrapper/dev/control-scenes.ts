// The design page's scenes of the player's play controls: autoplay (W-61,
// RFC-010 D), the start control's split segment, its popover, a config game's
// strategy, and a run; and the menu's Sound switch (W-57, RFC-012).
// Serve-only, never built (see scenes.ts).

import type { Scene } from "./scenes.ts";

/** The operator policy of the autoplay scenes: five counts, no loss limit. */
const POLICY: NonNullable<Scene["autoplay"]> = {
  counts: [5, 10, 25, 50, 100],
  minIntervalMs: 2000,
  requireLossLimit: false,
};

export const autoplayScenes = (): Readonly<Record<string, Scene>> => ({
  autoplay: {
    title: "Autoplay offered",
    vector: "book-lifecycle-idle",
    turbo: "off",
    autoplay: POLICY,
  },
  "autoplay-open": {
    title: "Autoplay popover",
    vector: "book-lifecycle-idle",
    turbo: "off",
    autoplay: POLICY,
    press: ".se-autoplay",
  },
  "autoplay-strategy": {
    title: "Autoplay popover, config game's strategy",
    vector: "coinflip-idle",
    turbo: "off",
    autoplay: { ...POLICY, requireLossLimit: true },
    steps: [3, 3, 4, 4],
    press: ".se-autoplay",
  },
  "autoplay-stopped-win": {
    title: "Autoplay stopped on a win",
    vector: "book-lifecycle-idle",
    turbo: "off",
    autoplay: POLICY,
    autoplayStop: "win",
  },
  "autoplay-stopped-not-legal": {
    title: "Autoplay stopped, step not open",
    vector: "coinflip-idle",
    turbo: "off",
    autoplay: POLICY,
    steps: [3, 3, 4, 4],
    autoplayStop: "not-legal",
  },
  "autoplay-running": {
    title: "Autoplay running",
    vector: "book-lifecycle-idle",
    turbo: "off",
    autoplay: POLICY,
    autoplayLeft: 7,
  },
});

/** The menu of a `sound` game (W-57, RFC-012): its switch, and its notices. */
export const soundScenes = (): Readonly<Record<string, Scene>> => ({
  "menu-sound": {
    title: "Menu open, Sound switch",
    vector: "coinflip-idle",
    sound: "on",
    press: ".se-menu-button",
  },
  "menu-sound-blocked": {
    title: "Menu open, sound blocked",
    vector: "coinflip-idle",
    sound: "blocked",
    press: ".se-menu-button",
  },
  "menu-sound-unavailable": {
    title: "Menu open, sound unavailable",
    vector: "book-lifecycle-idle",
    sound: "unavailable",
    press: ".se-menu-button",
  },
});
