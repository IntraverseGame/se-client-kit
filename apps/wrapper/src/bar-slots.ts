// The bar's slots (W-57): keyboard access to overflowing text, Space to start
// while the bar itself has focus, and focus-preserving controller layout changes.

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
  if (slot.nextElementSibling === before) return;
  const active = slot.ownerDocument.activeElement;
  parent.insertBefore(slot, before);
  if (active instanceof HTMLElement && slot.contains(active)) {
    active.focus({ preventScroll: true });
  }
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
