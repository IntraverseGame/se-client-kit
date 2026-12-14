// The bar's furniture around the round (RFC-005): the menu (bar-menu.ts) with
// the lobby and the deposit as W-49f offers them, and the session summary; the
// lobby as a visible control in the session-ended state, where it is the only
// way out (W-49f: "Relaunch from the lobby"; the stage's cover shows it); the
// round receipt (W-59); and the
// Turbo button beside the start control, only for a game that declared the
// `turbo` capability (RFC-010): a native button with `role="switch"` built
// once and updated in place, so it keeps the focus; for any other game it is
// not in the page at all. A run of autoplay counts as a call in flight for
// W-49f: no lobby and no deposit until it stops.

import { createMenuView, type RecentRound } from "./bar-menu.ts";
import type { Builder, Sections } from "./dom.ts";
import { createChipView } from "./fairness-view.ts";
import { chipOf, endedAtReceiptChip } from "./fairness.ts";
import { glyph } from "./icons.ts";
import type { Localized } from "./messages.ts";
import { linkPlan, linkView } from "./operator-links.ts";
import { verifyUrlFor } from "./verify-link.ts";
import type { ViewOptions } from "./view-options.ts";
import type { WrapperState } from "./wrapper-state.ts";

/** A round's verify link, with its kept evidence when the tab has some. */
const verifyOf =
  (base: string, options: ViewOptions) =>
  (roundId: string): string =>
    verifyUrlFor(base, roundId, options.evidence?.fragment(roundId));

/** The menu's list: round ids and verify links only (W-100). */
const recentOf =
  (overlap: NonNullable<ViewOptions["overlap"]>, options: ViewOptions) =>
  (): readonly RecentRound[] =>
    overlap.recent().map(roundId =>
      options.verifyBaseUrl === undefined
        ? { roundId }
        : {
            roundId,
            verify: verifyOf(options.verifyBaseUrl, options)(roundId),
          },
    );

export type BarChrome = {
  readonly menu: HTMLElement;
  readonly chip: HTMLElement;
  readonly relaunch: HTMLElement;
  /** Where the Turbo button goes: empty unless the game declared `turbo`. */
  readonly turbo: HTMLElement;
  readonly show: (
    state: WrapperState,
    options: ViewOptions,
    localized: Localized,
  ) => void;
};

/** The states with no session yet, where the bar has no menu (W-57). */
const NO_SESSION: ReadonlySet<string> = new Set([
  "loading",
  "configuration-error",
  "unsupported-browser",
]);

export const createBarChrome = (
  doc: Document,
  el: Builder,
  section: Sections,
  announce: (text: string) => void,
): BarChrome => {
  const chip = createChipView(el, doc);
  const menu = createMenuView(el, doc);
  const relaunch = el("div", { class: "se-links se-relaunch" });
  // The Turbo switch (RFC-010): its label is its accessible name,
  // `aria-checked` its state. Under 66rem the bolt over the switch's track, its
  // label for assistive technology only; from 66rem the bolt, the label, and
  // the track.
  let turboView: ViewOptions["settings"];
  const turboLabel = el("span", { class: "se-turbo__label" });
  const turbo = el(
    "button",
    {
      type: "button",
      role: "switch",
      class: "se-turbo",
      "data-focus-key": "turbo",
    },
    [
      glyph(doc, "bolt"),
      turboLabel,
      el("span", { class: "se-switch-track", "aria-hidden": "true" }, [
        el("i", { class: "se-switch-thumb" }),
      ]),
    ],
  );
  turbo.addEventListener("click", () => {
    turboView?.setTurbo(!turboView.current().turbo);
  });
  const turboSlot = el("div", { class: "se-turbo-slot" });
  const showTurbo = (state: WrapperState, options: ViewOptions): void => {
    turboView = state.blocking === undefined ? options.settings : undefined;
    if (turboView === undefined) turbo.remove();
    else if (!turbo.isConnected) turboSlot.append(turbo);
    turbo.setAttribute(
      "aria-checked",
      String(turboView?.current().turbo === true),
    );
  };
  const show = (
    state: WrapperState,
    options: ViewOptions,
    localized: Localized,
  ): void => {
    const m = localized.messages;
    const busy =
      options.calling === true || options.autoplay?.run !== undefined;
    const offer = linkPlan(state, options.links, busy);
    const { lobby, ...others } = offer;
    const leaving = lobby?.label === "action.relaunch";
    section(
      relaunch,
      JSON.stringify([localized.language, leaving, offer]),
      () => (leaving ? linkView(el, m, { lobby }) : []),
    );
    menu.show(
      state.blocking !== undefined && NO_SESSION.has(state.blocking)
        ? undefined
        : {
            m,
            links: leaving ? others : offer,
            summary: options.summary,
            ...(options.delegation === undefined
              ? {}
              : { delegation: options.delegation }),
            // Every game takes a typed seed for the next bet (W-83).
            ...(options.intents.seed === undefined
              ? {}
              : { seed: options.intents.seed }),
            // Overlapping book rounds list the page's ended rounds (W-100).
            ...(options.overlap === undefined
              ? {}
              : {
                  recent: recentOf(options.overlap, options),
                  ...(options.intents.copyText === undefined
                    ? {}
                    : { copy: options.intents.copyText }),
                  announce,
                }),
          },
    );
    // A released result of an overlapping round shows its own receipt: its
    // round id and verify link (W-100).
    // One that ended at its receipt is not being checked here (W-100).
    const released = options.overlap?.result;
    chip.show(
      released?.endedAtReceipt === true
        ? endedAtReceiptChip(released.roundId, released.check)
        : chipOf(
            released === undefined
              ? state
              : {
                  ...state,
                  snapshot: released.snapshot,
                  check: released.check,
                },
          ),
      { el, doc, m, options, announce },
    );
    turboLabel.textContent = m["turbo.label"];
    turbo.title = m["turbo.hint"];
    showTurbo(state, options);
  };
  return Object.freeze({
    menu: menu.element,
    chip: chip.element,
    relaunch,
    turbo: turboSlot,
    show,
  });
};
