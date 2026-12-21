// The bar's slots in each controller's order (W-57, W-104): the default bar's
// one panel, the vertical controller's column, and the split controller's bet
// last, the focus kept as the slots move.

import { describe, expect, it } from "vitest";

import { arrangeSlots, createBarSlots } from "./bar-slots.ts";
import { elementBuilder } from "./dom.ts";

const slotsOf = () => {
  globalThis.document.body.replaceChildren();
  const el = elementBuilder(globalThis.document);
  const parts = {
    lines: [el("div", { class: "se-alert" })],
    menu: el("button", { type: "button", class: "se-menu-button" }),
    balance: el("div", { class: "se-balance" }),
    bet: el("div", { class: "se-bet-slot" }, [
      el("button", { type: "button", class: "se-stepper__step" }),
    ]),
    status: el("div", { class: "se-status-slot" }),
    chip: el("button", { type: "button", class: "se-chip" }),
    start: el("div", { class: "se-start-slot" }),
  };
  const slots = createBarSlots(el, parts);
  globalThis.document.body.append(slots.bar);
  return { slots, parts };
};

/** The bar's slots in document order. */
const order = (bar: HTMLElement): string[] =>
  [...bar.children].map(element => element.className);

describe("the bar's slots in each controller's order (W-57, W-104)", () => {
  it("puts the default bar in its one line's order", () => {
    const { slots } = slotsOf();
    arrangeSlots(slots, {});
    expect(order(slots.bar)).toEqual([
      "se-lines",
      "se-menu-slot",
      "se-balance",
      "se-bet-slot",
      "se-status-slot",
      "se-proof-slot",
      "se-start-slot",
    ]);
  });

  it("moves no slot when the order already holds, so an open popover stays open", () => {
    for (const options of [{}, { vertical: true }, { split: true }]) {
      const { slots } = slotsOf();
      arrangeSlots(slots, options);
      const moved: Node[] = [];
      const observer = new MutationObserver(records => {
        for (const record of records) moved.push(...record.addedNodes);
      });
      observer.observe(slots.bar, { childList: true });
      arrangeSlots(slots, options);
      arrangeSlots(slots, options);
      observer
        .takeRecords()
        .forEach(record => moved.push(...record.addedNodes));
      observer.disconnect();
      expect(moved).toEqual([]);
    }
  });

  it("puts the vertical controller in the column's order", () => {
    const { slots } = slotsOf();
    arrangeSlots(slots, {});
    arrangeSlots(slots, { vertical: true });
    expect(order(slots.bar)).toEqual([
      "se-lines",
      "se-menu-slot",
      "se-balance",
      "se-proof-slot",
      "se-mode-slot",
      "se-bet-slot",
      "se-settings-slot",
      "se-start-slot",
      "se-status-slot",
    ]);
    // Leaving the controller takes the two slots out again.
    arrangeSlots(slots, {});
    expect(order(slots.bar)).not.toContain("se-mode-slot");
    expect(order(slots.bar)).not.toContain("se-settings-slot");
  });

  it("keeps the focus on a switch's option as the vertical slots are placed", () => {
    const { slots } = slotsOf();
    arrangeSlots(slots, { vertical: true });
    const option = globalThis.document.createElement("button");
    slots.mode.append(option);
    option.focus();
    arrangeSlots(slots, { vertical: true });
    expect(globalThis.document.activeElement).toBe(option);
  });

  it("keeps the split controller's bet last", () => {
    const { slots } = slotsOf();
    arrangeSlots(slots, {});
    arrangeSlots(slots, { split: true });
    expect(order(slots.bar).slice(-4)).toEqual([
      "se-status-slot",
      "se-proof-slot",
      "se-start-slot",
      "se-bet-slot",
    ]);
  });

  it("keeps the focus on the control that held it as the slots move", () => {
    const { slots, parts } = slotsOf();
    arrangeSlots(slots, { vertical: true });
    parts.chip.focus();
    arrangeSlots(slots, {});
    expect(globalThis.document.activeElement).toBe(parts.chip);
    const step = parts.bet.querySelector("button");
    step?.focus();
    arrangeSlots(slots, { split: true });
    expect(globalThis.document.activeElement).toBe(step);
  });
});
