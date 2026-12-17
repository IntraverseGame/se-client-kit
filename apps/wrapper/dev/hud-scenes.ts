// The design page's scenes of a game granted the HUD (W-104 to W-112,
// RFC-013): the hidden bar's chip and badge, the toasts in each mode, the
// menu's items, the confirm of a raised stake, the autoplay dialog, a free bet
// armed from the menu, and the SDK gate's cover. Serve-only, never built (see
// scenes.ts).

import { createAutoplayDialog } from "../src/hud-autoplay-dialog.ts";
import { createRaiseConfirm } from "../src/hud-dialogs.ts";
import { messagesFor } from "../src/messages.ts";
import type { RoundCheck } from "../src/round-input.ts";
import { platformTimers } from "../src/timers.ts";
import type { ShownGrant } from "../src/view-options.ts";
import type { WrapperApp } from "../src/wrapper-app.ts";
import type { Scene } from "./scenes.ts";

/** What the HUD's wiring would have told the UI. */
export type HudScene = {
  readonly toasts: "game" | "wrapper";
  /** The stake the game armed, as the chip shows it. */
  readonly armed?: string;
  /** One free-bet grant, its switch on (W-112). */
  readonly freeBet?: true;
  /** The Wrapper's dialog over the frame (W-106, W-111). */
  readonly dialog?: "raise" | "keep" | "autoplay";
  /** The SDK gate blocked the game (W-110). */
  readonly blocked?: true;
};

/** A grant of one €1.00 free bet. */
export const HUD_GRANT: ShownGrant = {
  grantId: "grant-design-1",
  stake: {
    value: "100",
    decimals: 2,
    unit: "EUR",
    formatted: "€1.00",
  },
  usesRemaining: 3,
};

/** Shows `scene` as the wiring would, once the Snapshot is accepted. */
export const showHud = (app: WrapperApp, scene: HudScene): void => {
  const { messages: m } = messagesFor("en");
  const timers = platformTimers(globalThis);
  // The gate's cover is any game's, granted or not (W-110).
  if (scene.blocked === true) {
    app.gameBlocked();
    return;
  }
  app.hud({
    toasts: scene.toasts,
    ...(scene.armed === undefined ? {} : { armed: scene.armed }),
    dialogOpen: scene.dialog !== undefined,
  });
  if (scene.freeBet === true) {
    // The grants read is a promise: the switch goes on once it settled.
    setTimeout(() => app.freeBet()?.toggle(true), 0);
  }
  if (scene.dialog === "raise" || scene.dialog === "keep") {
    const confirm = createRaiseConfirm(document, timers);
    document.body.append(confirm.element);
    void confirm.ask(
      m,
      "en",
      scene.dialog === "raise"
        ? { kind: "raise", stake: "€10.00", last: "€1.00" }
        : { kind: "keep", stake: "€1.00" },
    );
  }
  if (scene.dialog === "autoplay") {
    const dialog = createAutoplayDialog(document, timers);
    document.body.append(dialog.element);
    void dialog.ask(
      m,
      "en",
      {
        counts: [5, 10, 25, 50, 100],
        rounds: 25,
        requireLossLimit: true,
        stake: { formatted: "€5.00", decimals: 2 },
        lossLimit: "2500",
        stopOnWin: true,
        strategy: { options: 2, steps: 5 },
      },
      () => "begun",
    );
  }
};

export const hudScenes = (
  playing: RoundCheck,
): Readonly<Record<string, Scene>> => ({
  "hud-idle": {
    title: "Granted HUD, idle",
    vector: "coinflip-idle",
    hud: { toasts: "wrapper", armed: "€1.00" },
  },
  "hud-demo": {
    title: "Granted HUD, demo",
    vector: "coinflip-idle",
    demo: true,
    hud: { toasts: "wrapper", armed: "€1.00" },
  },
  "hud-free-bet": {
    title: "Granted HUD, free bet armed",
    vector: "coinflip-idle",
    hud: { toasts: "wrapper", armed: "€1.00", freeBet: true },
  },
  "hud-toast-wrapper": {
    title: "Granted HUD, toasts: wrapper",
    vector: "coinflip-starting",
    hud: { toasts: "wrapper", armed: "€1.00" },
  },
  "hud-toast-game": {
    title: "Granted HUD, toasts: game",
    vector: "coinflip-starting",
    hud: { toasts: "game", armed: "€1.00" },
  },
  "hud-unconfirmed": {
    title: "Granted HUD, offline",
    vector: "coinflip-active",
    check: playing,
    offline: true,
    hud: { toasts: "game", armed: "€1.00" },
  },
  "hud-menu": {
    title: "Granted HUD, menu open",
    vector: "coinflip-active",
    check: { ...playing, cashOutOffered: true },
    press: ".se-menu-button",
    hud: { toasts: "wrapper", armed: "€1.00", freeBet: true },
  },
  "hud-confirm": {
    title: "Granted HUD, raised stake",
    vector: "coinflip-idle",
    hud: { toasts: "wrapper", armed: "€10.00", dialog: "raise" },
  },
  "hud-keep-playing": {
    title: "Granted HUD, keep playing?",
    vector: "coinflip-idle",
    hud: { toasts: "wrapper", armed: "€1.00", dialog: "keep" },
  },
  "hud-autoplay": {
    title: "Granted HUD, autoplay dialog",
    vector: "coinflip-idle",
    hud: { toasts: "wrapper", armed: "€5.00", dialog: "autoplay" },
  },
  "hud-blocked": {
    title: "Game needs an update",
    vector: "coinflip-idle",
    hud: { toasts: "wrapper", blocked: true },
  },
  "hud-blocked-open": {
    title: "Game needs an update, round open",
    vector: "coinflip-active",
    check: { ...playing, cashOutOffered: true },
    hud: { toasts: "wrapper", blocked: true },
  },
});
