// The default bar as pills (W-57): the slots in the pills' visual and tab
// order, the vertical and split controllers' own orders kept, the focus kept
// as the slots move at the breakpoint, and the stylesheet half: the pills only
// where the bar carries `data-pills`, each a surface of its own on the glass
// when the bar floats, and the ledger no box of its own in a controller the
// game named. The browser rows (T-14, T-31) check the rendered layout.

import { readFileSync } from "node:fs";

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

/** The bar's slots in document order, the ledger's own among them. */
const order = (bar: HTMLElement): string[] =>
  [...bar.querySelectorAll(":scope > *, :scope > .se-ledger > *")].map(
    element => element.className,
  );

describe("the bar's slots in each controller's order (W-57, W-104)", () => {
  it("puts the pills in their visual order: ledger with the receipt, status, bet, action", () => {
    const { slots } = slotsOf();
    arrangeSlots(slots, {});
    expect(Object.hasOwn(slots.bar.dataset, "pills")).toBe(true);
    expect(order(slots.bar)).toEqual([
      "se-lines",
      "se-ledger",
      "se-menu-slot",
      "se-balance",
      "se-proof-slot",
      "se-status-slot",
      "se-bet-slot",
      "se-start-slot",
    ]);
  });

  it("puts the vertical controller in the column's order, the ledger's slots the bar's own", () => {
    const { slots } = slotsOf();
    arrangeSlots(slots, {});
    arrangeSlots(slots, { vertical: true });
    expect(Object.hasOwn(slots.bar.dataset, "pills")).toBe(false);
    expect(order(slots.bar)).toEqual([
      "se-lines",
      "se-ledger",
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

  it("moves no slot when the order already holds, so an open popover stays open", () => {
    for (const options of [{}, { vertical: true }, { split: true }]) {
      const { slots } = slotsOf();
      arrangeSlots(slots, options);
      const moved: Node[] = [];
      const observer = new MutationObserver(records => {
        for (const record of records) moved.push(...record.addedNodes);
      });
      observer.observe(slots.bar, { childList: true, subtree: true });
      arrangeSlots(slots, options);
      arrangeSlots(slots, options);
      observer
        .takeRecords()
        .forEach(record => moved.push(...record.addedNodes));
      observer.disconnect();
      expect(moved).toEqual([]);
    }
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
    expect(Object.hasOwn(slots.bar.dataset, "pills")).toBe(false);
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

describe("the pills' stylesheet (W-57)", () => {
  const stylesheet = readFileSync(
    `${import.meta.dirname}/styles.css`,
    "utf8",
  ).replaceAll("\r\n", "\n");
  const rule = (selector: string): string | undefined =>
    stylesheet.split(`${selector} {\n`)[1]?.split("\n}")[0];

  it("draws the receipt's return to player from its attributes; its name says it (receipt.test.ts)", () => {
    expect(rule(".se-receipt__rtp::after")).toContain(
      "content: attr(data-rtp);",
    );
    expect(
      rule("  .se-main > .se-bar[data-pills] .se-receipt__rtp::before"),
    ).toContain('content: attr(data-key) " ";');
  });

  it("dashes the receipt's shield while its checks run, so it is not read as no round yet (W-59)", () => {
    expect(
      rule(
        '.se-main\n  > .se-bar[data-pills]\n  .se-chip[data-kind="checking"]\n  .se-glyph--shield',
      ),
    ).toContain("stroke-dasharray: 3 2.5;");
  });

  it("keeps the ledger pill while its receipt shows", () => {
    expect(stylesheet).toContain(
      "      .se-demo-badge,\n      .se-chip-anchor:not([hidden])\n",
    );
  });

  it("draws the two-speed switch in system colours under forced colours, its state by place and colour (T-14b)", () => {
    const forced = stylesheet
      .split(
        '@media (forced-colors: active) {\n  :is(.se-main[data-controller="vertical"], .se-main > .se-bar[data-pills])\n',
      )[1]
      ?.split("\n}\n")[0];
    expect(forced).toMatch(
      /\.se-switch-track \{\s*outline: var\(--ds-hairline\) solid CanvasText;\s*background: Canvas;/u,
    );
    expect(forced).toMatch(
      /\.se-switch-thumb \{\s*border-color: Highlight;\s*background: Highlight;/u,
    );
    expect(forced).toMatch(
      /\[aria-checked="true"\]\s*\.se-switch-track::after \{\s*color: HighlightText;/u,
    );
    expect(forced).toMatch(
      /\[aria-checked="true"\]\s*\.se-switch-track::before \{\s*color: CanvasText;/u,
    );
  });

  it("draws the ledger as no box of its own outside the pills", () => {
    expect(rule(".se-ledger")).toContain("display: contents;");
  });

  it("scopes every pill rule to the bar's `data-pills`, never to a named controller", () => {
    const block = String(
      stylesheet.split("/*\n * The default bar as pills").at(1),
    );
    expect(block).toContain("data-pills");
    expect(block).not.toMatch(/data-controller/u);
  });

  it("makes the bar between the pills no surface and no hit target", () => {
    const bar = rule(".se-main > .se-bar[data-pills]");
    expect(bar).toContain("pointer-events: none;");
    expect(rule('.se-main[data-bar="float"] > .se-bar[data-pills]')).toMatch(
      /background: transparent;[\s\S]*backdrop-filter: none;/u,
    );
  });

  it("puts each floating pill on the bar's glass, dimmed and blurred as the bar was", () => {
    const glass = stylesheet
      .split(
        '.se-main[data-bar="float"] > .se-bar[data-pills] .se-ledger::before,\n',
      )[1]
      ?.split("\n}")[0];
    expect(glass).toContain("background: var(--se-glass);");
    expect(glass).toContain(
      "backdrop-filter: blur(var(--se-glass-blur)) saturate(1.6)\n    brightness(var(--se-glass-dim));",
    );
  });
});
