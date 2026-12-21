// The bar's slots (W-57): keyboard access to overflowing text, Space to start
// while the bar itself has focus, and the controllers' slot orders, the focus
// kept as they change.

import {
  type BarParts,
  type Builder,
  type Sections,
  withFocusKey,
} from "./dom.ts";

/**
 * A slot whose text does not fit scrolls inside the bar and is reachable by
 * keyboard while it overflows (W-57): `tabindex="0"` then, none otherwise. The
 * status slot and the alert line's own box are such slots. Checked on every
 * update and on every size change of the bar (height-observer.ts), since a
 * width, zoom, or text-size change can make it overflow with no state change.
 */
export const markOverflow = (slot: Element): void => {
  if (
    slot.scrollHeight > slot.clientHeight ||
    slot.scrollWidth > slot.clientWidth
  ) {
    slot.setAttribute("tabindex", "0");
  } else {
    slot.removeAttribute("tabindex");
  }
};

/** Space starts a round while the focus is on the bar itself (Q5). */
export const spaceStarts = (bar: HTMLElement): void => {
  bar.addEventListener("keydown", event => {
    if (event.target !== bar || event.key !== " " || event.repeat) return;
    const start = bar.querySelector<HTMLButtonElement>(
      'button.se-start[data-focus-key="start"]',
    );
    if (
      start === null ||
      start.disabled ||
      start.getAttribute("aria-disabled") === "true"
    ) {
      return;
    }
    event.preventDefault();
    start.click();
  });
};

/** Reorder a slot to follow the visual order, without dropping its focus. */
export const placeSlot = (
  parent: HTMLElement,
  slot: HTMLElement,
  before: HTMLElement | null,
): void => {
  if (slot.parentElement === parent && slot.nextElementSibling === before) {
    return;
  }
  const active = slot.ownerDocument.activeElement;
  parent.insertBefore(slot, before);
  if (active instanceof HTMLElement && slot.contains(active)) {
    active.focus({ preventScroll: true });
  }
};

/** The bar's slots, in the order the controllers place them. */
export type BarSlots = {
  readonly bar: HTMLElement;
  /** The ledger pill: the menu, the balance, and in the pills the receipt. */
  readonly ledger: HTMLElement;
  readonly status: HTMLElement;
  readonly bet: HTMLElement;
  readonly proof: HTMLElement;
  readonly start: HTMLElement;
};

/** The bar's parts, built by bar-view.ts and bar-chrome.ts. */
export type BarSlotParts = {
  /** The alert line and the note line. */
  readonly lines: readonly HTMLElement[];
  readonly menu: HTMLElement;
  readonly balance: HTMLElement;
  readonly bet: HTMLElement;
  readonly status: HTMLElement;
  /** The round receipt's chip. */
  readonly chip: HTMLElement;
  readonly start: HTMLElement;
};

/** The bar and its slots, in the vertical controller's order (W-57). */
export const createBarSlots = (el: Builder, parts: BarSlotParts): BarSlots => {
  const ledger = el("div", { class: "se-ledger" }, [
    el("div", { class: "se-menu-slot" }, [parts.menu]),
    parts.balance,
  ]);
  const proof = el("div", { class: "se-proof-slot" }, [parts.chip]);
  const bar = el("div", { class: "se-bar", tabindex: "-1", role: "region" }, [
    // The lines above the bar (W-57), over the stage's bottom edge, their text
    // in full: the alert line, then the note line. First in the bar, as they
    // are seen first.
    el("div", { class: "se-lines" }, [...parts.lines]),
    ledger,
    parts.bet,
    parts.status,
    proof,
    parts.start,
  ]);
  return {
    bar,
    ledger,
    status: parts.status,
    bet: parts.bet,
    proof,
    start: parts.start,
  };
};

/**
 * The slots in the visual order of the bar's layout, so the focus order follows
 * it (W-57): in the default bar's pills, the ledger pill (menu, balance,
 * receipt), the status, the bet pill, and the action pill; in the vertical
 * controller the menu, the balance, the bet, the status, the receipt, and the
 * start, with the split controller's bet last (W-104). The ledger is one pill
 * only in the pills; elsewhere its slots are the bar's grid items. `options`
 * name a controller only where its layout shows (render.ts).
 */
export const arrangeSlots = (
  slots: BarSlots,
  options: { readonly vertical?: boolean; readonly split?: boolean },
): void => {
  const { bar, ledger, status, bet, proof, start } = slots;
  const pills = options.vertical !== true && options.split !== true;
  bar.toggleAttribute("data-pills", pills);
  if (pills) {
    placeSlot(ledger, proof, null);
    placeSlot(bar, bet, start);
    placeSlot(bar, status, bet);
    return;
  }
  placeSlot(bar, status, start);
  placeSlot(bar, proof, start);
  placeSlot(bar, bet, options.split === true ? null : status);
};

/** Persistent Turbo beside the start, with a second slot for split autoplay. */
export const createStartSlot = (
  el: Builder,
  section: Sections,
  turbo: HTMLElement,
) => {
  const controls = el("div", { class: "se-controls" });
  const autoplay = el("div", { class: "se-autoplay-slot" });
  const secondary = el("div", { class: "se-secondary-controls" }, [
    turbo,
    autoplay,
  ]);
  const element = el("div", { class: "se-start-slot" }, [secondary, controls]);
  const doc = element.ownerDocument;

  const show = (key: string, parts: BarParts, split: boolean): void => {
    const active = doc.activeElement;
    const held =
      active instanceof HTMLElement && element.contains(active)
        ? active.dataset["focusKey"]
        : undefined;
    placeSlot(element, secondary, split ? null : controls);
    section(controls, key, () => parts.controls);
    section(autoplay, key, () => [parts.autoplay]);
    // At the breakpoint Autoplay moves between sections. Follow its key.
    if (held !== undefined && doc.activeElement === doc.body) {
      withFocusKey(element, held)?.focus({ preventScroll: true });
    }
  };

  return { element, show };
};
