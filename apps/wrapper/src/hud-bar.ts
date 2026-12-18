// What the band holds over a granted game's frame's bottom (W-108): the
// armed-stake chip, the balance chip (D4: under W-101's reveal hold, as the
// bar's balance; never sent to the game), and the demo badge beside the menu,
// and the menu's own
// items, first in it: the balance, then what the bar held (Cash out, Stop
// autoplay, the free-bet picker and "Place free bet", W-112). "Cash out" also
// shows under a closed bridge or the SDK gate's cover while a round is open
// (decisions 62, 94). Which statuses still show is bar-state.ts's `toastShown`;
// the frame's input rule is stage-plan.ts's (W-109).

import { balanceHeld } from "./bar-parts.ts";
import {
  button,
  type Builder,
  demoBadge,
  field,
  type Sections,
} from "./dom.ts";
import { freeBetControl } from "./free-bet-control.ts";
import type { Localized, Messages } from "./messages.ts";
import type { FreeBetView, ViewOptions } from "./view-options.ts";
import type { WrapperState } from "./wrapper-state.ts";

/**
 * A game granted the HUD (W-104 to W-112), from the `controls` grant's effect
 * on: the bar is hidden, and its furniture stays over the frame.
 */
export type HudView = {
  /** Who shows the non-blocking statuses (W-108): the Wrapper or the game. */
  readonly toasts: "game" | "wrapper";
  /** The armed stake's `formatted`, the chip's amount (W-108, decision 101). */
  readonly armed?: string;
  /** The Wrapper's autoplay dialog or confirm of a raised stake is open. */
  readonly dialogOpen: boolean;
};

/**
 * A chip: the armed stake's (W-108, decision 101; "Stake" or "Free bet") or the
 * balance's (D4). A Wrapper-owned label, not a control, with the label and the
 * amount as text; its accessible name is that text. A change is not announced.
 */
const chip = (
  el: Builder,
  attributes: Record<string, string>,
  label: string,
  amount: string,
): HTMLElement =>
  el("p", attributes, [
    el("span", { class: "se-stake-chip__label" }, [label]),
    " ",
    el("span", { class: "se-stake-chip__amount" }, [amount]),
  ]);

/** The balance `formatted` as the bar would show it: "Updating" while held. */
const balanceOf = (
  state: WrapperState,
  options: ViewOptions,
  m: Messages,
  formatted: string,
): string =>
  balanceHeld(state, options) ? m["label.balanceUpdating"] : formatted;

export type HudSlot = {
  readonly element: HTMLElement;
  /** Shows the chip and the badge of a granted game (W-108, W-102). */
  readonly show: (
    state: WrapperState,
    options: ViewOptions,
    localized: Localized,
  ) => void;
};

export const createHudSlot = (el: Builder, section: Sections): HudSlot => {
  const element = el("div", { class: "se-hud-slot" });
  return {
    element,
    show: (state, options, { messages: m, language }) => {
      const { hud, freeBet } = options;
      const free =
        freeBet?.on === true ? freeBet.chosen.stake.formatted : undefined;
      const amount = free ?? hud?.armed;
      const demo = state.snapshot?.context.mode === "demo";
      const figure = state.snapshot?.bet.balance.formatted;
      const balance =
        figure === undefined ? undefined : balanceOf(state, options, m, figure);
      section(
        element,
        JSON.stringify([
          language,
          hud === undefined,
          amount,
          free,
          demo,
          balance,
        ]),
        () =>
          hud === undefined
            ? []
            : [
                amount !== undefined &&
                  chip(
                    el,
                    {
                      class: "se-stake-chip",
                      "data-free": String(free !== undefined),
                    },
                    m[free === undefined ? "hud.stake" : "hud.freeBetStake"],
                    amount,
                  ),
                // The balance chip (D4): the stake chip's look.
                balance !== undefined &&
                  chip(
                    el,
                    { class: "se-balance-chip" },
                    m["hud.balance"],
                    balance,
                  ),
                demo && demoBadge(el, m),
              ],
      );
    },
  };
};

/** The menu's items for a granted game or a closed bridge's open round. */
export type HudMenu = {
  /** The balance's `formatted`, shown whenever the menu opens (decision 7). */
  readonly balance?: string;
  readonly cashOut?: () => void;
  /** The free-bet picker and "Place free bet" (W-112). */
  readonly freeBet?: {
    readonly view: FreeBetView;
    readonly place: () => void;
    readonly busy: boolean;
  };
  readonly stopAutoplay?: () => void;
};

/** The menu's items, or none for a game the bar serves. */
export const hudMenuOf = (
  state: WrapperState,
  options: ViewOptions,
  m: Messages,
): HudMenu | undefined => {
  const { hud, intents, freeBet, autoplay } = options;
  const closed = state.gameIncompatible === true || state.gameBlocked === true;
  if (hud === undefined && !closed) return undefined;
  const { snapshot, check } = state;
  const busy = options.calling === true || autoplay?.run !== undefined;
  const { cashOut, start, stopAutoplay } = intents;
  return {
    ...(hud !== undefined && snapshot !== undefined
      ? {
          balance: balanceOf(state, options, m, snapshot.bet.balance.formatted),
        }
      : {}),
    ...(state.blocking === undefined &&
    check?.cashOutOffered === true &&
    cashOut !== undefined &&
    options.calling !== true
      ? { cashOut }
      : {}),
    ...(hud !== undefined && autoplay?.run !== undefined && stopAutoplay
      ? { stopAutoplay }
      : {}),
    ...(hud !== undefined &&
    freeBet !== undefined &&
    start !== undefined &&
    state.blocking === undefined
      ? {
          freeBet: {
            view: freeBet,
            // A free bet starts only from here, the Wrapper's own control.
            place: () => {
              start(freeBet.chosen.stake, freeBet.chosen.grantId);
            },
            busy,
          },
        }
      : {}),
  };
};

const primary = (control: HTMLButtonElement): HTMLButtonElement => {
  control.classList.add("se-button--primary");
  return control;
};

/** What re-renders the items when it moves. */
export const hudMenuKey = (hud: HudMenu | undefined): unknown =>
  hud === undefined
    ? null
    : [
        hud.balance ?? null,
        hud.cashOut !== undefined,
        hud.stopAutoplay !== undefined,
        hud.freeBet === undefined
          ? null
          : [
              hud.freeBet.view.on,
              hud.freeBet.view.chosen.grantId,
              hud.freeBet.view.grants,
              hud.freeBet.busy,
            ],
      ];

/** The items; each action closes the menu (`close`) first. */
export const hudMenuItems = (
  el: Builder,
  m: Messages,
  hud: HudMenu,
  close: () => void,
): HTMLElement => {
  const act = (action: (() => void) | undefined) => (): void => {
    close();
    action?.();
  };
  const free = hud.freeBet;
  const place =
    free?.view.on === true
      ? primary(
          button(
            el,
            m["hud.placeFreeBet"],
            "menu-place-free-bet",
            free.busy ? () => {} : act(free.place),
          ),
        )
      : undefined;
  if (free?.busy === true) place?.setAttribute("aria-disabled", "true");
  return el("section", { class: "se-hud-menu" }, [
    hud.balance !== undefined && field(el, m["hud.balance"], hud.balance),
    hud.cashOut !== undefined &&
      primary(
        button(el, m["action.cashOut"], "menu-cash-out", act(hud.cashOut)),
      ),
    hud.stopAutoplay !== undefined &&
      button(
        el,
        m["autoplay.stop"],
        "menu-stop-autoplay",
        act(hud.stopAutoplay),
      ),
    free !== undefined &&
      el("div", { class: "se-hud-menu__free" }, [
        freeBetControl(el, m, free.view, free.busy),
        place ?? false,
      ]),
  ]);
};
