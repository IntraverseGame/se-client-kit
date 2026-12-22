// The design page's scenes of the bar's popovers: the menu, with the game's
// Sound switch on and off (ADR-020), and the round receipt. Serve-only, never
// built (see scenes.ts).

import type { Scene } from "./scenes.ts";

export const MENU_SCENES: Readonly<Record<string, Scene>> = {
  menu: {
    title: "Menu open",
    vector: "coinflip-idle",
    turbo: "off",
    sound: "on",
    press: ".se-menu-button",
  },
  "menu-sound-off": {
    title: "Menu open, Sound off",
    vector: "coinflip-idle",
    turbo: "off",
    sound: "off",
    press: [".se-menu-button", ".se-sound"],
  },
  fairness: {
    title: "Fairness popover",
    vector: "coinflip-idle",
    turbo: "off",
    press: ".se-receipt",
  },
};
