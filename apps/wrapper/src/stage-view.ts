// The stage (W-57): the game frame, mounted once by the session and kept in
// one place at one size, and the overlay over it, a translucent scrim while
// the round is checked or an opaque cover (stage-plan.ts). The frame is
// `inert` in every state but a playable round (W-58), and hidden only in the
// final states. A cover shown "as the alert" holds the page's one
// `role="alert"` region in its message, the heading and its lines; the bar's
// alert line holds it otherwise.

import {
  ALERT_HEADING_ID,
  type Builder,
  type Child,
  COVER_HEADING_ID,
  heading,
  type Sections,
} from "./dom.ts";
import type { Messages } from "./messages.ts";
import type { Cover, Overlay, StagePlan } from "./stage-plan.ts";

export type StageView = {
  readonly element: HTMLElement;
  /** Where the session mounts the game's iframe (W-37). */
  readonly gameHost: HTMLElement;
  /** Applies a plan; answers whether the overlay's content changed. */
  readonly show: (plan: StagePlan, m: Messages, language: string) => boolean;
  /** The game's iframe element, once the session mounted it. */
  readonly frame: () => HTMLIFrameElement | null;
  /** The cover's heading, when a cover shows. */
  readonly coverHeading: () => HTMLElement | undefined;
  /** Whether the game's iframe element holds the focus. */
  readonly frameHasFocus: () => boolean;
  /**
   * Blurs the game's iframe element when it has the focus, so a heading can
   * take it (W-46) whatever the engine: some do not move the focus out of a
   * focused frame on `focus()` alone (Playwright 1.64's Firefox build did
   * not).
   */
  readonly blurFocusedFrame: () => void;
};

export const createStageView = (
  doc: Document,
  el: Builder,
  section: Sections,
  /** The bar's lobby control for the session-ended cover (W-49f, W-57). */
  relaunch: HTMLElement,
  /** The bar's kept rounds, under the relaunch control (W-89). */
  kept: HTMLElement,
): StageView => {
  const gameHost = el("div", { class: "se-game" });
  const overlay = el("div", { class: "se-overlay" });
  overlay.hidden = true;
  // The cover's message holds the alert region; the relaunch control and the
  // kept rounds follow it on the card, outside it, so the alert holds no
  // control and copying a kept round's id re-reads nothing (W-57, W-89).
  const message = el("div", { class: "se-cover__message" });
  const card = el("div", { class: "se-cover" }, [message, relaunch, kept]);
  const element = el("div", { class: "se-stage" }, [gameHost, overlay]);

  const frame = (): HTMLIFrameElement | null =>
    gameHost.querySelector("iframe");

  const frameHasFocus = (): boolean => {
    const active = doc.activeElement;
    return active instanceof HTMLIFrameElement && gameHost.contains(active);
  };

  /** The overlay's content: the scrim's line, or the cover's card. */
  const overlayView = (shown: Overlay): Child[] => {
    if (shown.form === "scrim") {
      return [el("p", { class: "se-overlay__text" }, [shown.text])];
    }
    return shown.form === "none" ? [] : [card];
  };

  /** The cover's message: its heading over its lines. */
  const messageView = (cover: Cover, m: Messages): Child[] => [
    heading(
      el,
      doc,
      "h1",
      cover.alert ? ALERT_HEADING_ID : COVER_HEADING_ID,
      cover.heading,
      cover.icon,
      m[`icon.${cover.icon}` as const],
    ),
    ...cover.lines.map(line => el("p", { class: "se-detail" }, [line])),
  ];

  const show = (plan: StagePlan, m: Messages, language: string): boolean => {
    const shown = plan.overlay;
    // The role first, then the card, then its words, so a cover shown as the
    // alert is inserted into an alert region (W-57).
    if (shown.form === "cover" && shown.cover.alert) {
      message.setAttribute("role", "alert");
    } else {
      message.removeAttribute("role");
    }
    const form = section(
      overlay,
      JSON.stringify(shown.form === "scrim" ? [language, shown] : shown.form),
      () => overlayView(shown),
    );
    // Emptied while no cover shows, so a cover that returns, the same one
    // too, fills its region again once the region is in the page.
    const words = section(
      message,
      shown.form === "cover" ? JSON.stringify([language, shown.cover]) : "",
      () => (shown.form === "cover" ? messageView(shown.cover, m) : []),
    );
    overlay.hidden = shown.form === "none";
    overlay.dataset["form"] = shown.form;
    gameHost.hidden = !plan.frameShown;
    // The frame takes input only in a playable round (W-58).
    frame()?.toggleAttribute("inert", plan.inert);
    return form || words;
  };

  return Object.freeze({
    element,
    gameHost,
    show,
    frame,
    coverHeading: (): HTMLElement | undefined =>
      overlay.dataset["form"] === "cover"
        ? (overlay.querySelector<HTMLElement>(".se-heading") ?? undefined)
        : undefined,
    frameHasFocus,
    blurFocusedFrame: (): void => {
      const active = doc.activeElement;
      if (frameHasFocus() && active instanceof HTMLElement) active.blur();
    },
  });
};
