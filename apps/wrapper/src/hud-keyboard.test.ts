// A granted game's bar takes no key (W-108, Q5): while the grant is in effect
// the bar's own controls are hidden and inert, the bar itself takes no focus,
// so a press on the armed-stake chip leaves the focus where it was, and Space
// starts no round from the hidden start control. Once the grant ends the bar's
// shortcut works again.

import { describe, expect, it } from "vitest";

import { mount } from "./fixtures/app.ts";
import { readOf } from "./fixtures/screen.ts";
import type { ShownAmount } from "./round-input.ts";

const GRANT = { toasts: "wrapper", armed: "€1.00", dialogOpen: false } as const;

const granted = () => {
  const ui = mount();
  const started: ShownAmount[] = [];
  ui.app.connect({
    readSnapshot: () => new Promise(() => {}),
    intents: { start: bet => started.push(bet) },
  });
  ui.app.accept(readOf("coinflip-idle"), "poll");
  ui.app.hud(GRANT);
  const bar = ui.host.querySelector<HTMLElement>(".se-bar");
  const chip = ui.host.querySelector<HTMLElement>(".se-stake-chip");
  if (bar === null || chip === null) throw new Error("no bar or chip");
  return { ...ui, started, bar, chip };
};

/** A mouse press: the focus goes to the nearest focusable ancestor, if any. */
const press = (target: HTMLElement): void => {
  target.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  target.closest<HTMLElement>("[tabindex]")?.focus();
  target.click();
};

const space = (target: Element): void => {
  target.dispatchEvent(
    new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true }),
  );
};

describe("a granted game's bar (W-108, Q5)", () => {
  it("takes no focus from a press on the chip, and Space places nothing", () => {
    const ui = granted();
    press(ui.chip);
    expect(document.activeElement).not.toBe(ui.bar);
    space(document.body);
    space(ui.bar);
    expect(ui.started).toEqual([]);
  });

  it("holds its hidden controls inert", () => {
    const ui = granted();
    for (const slot of [".se-balance", ".se-bet-slot", ".se-start-slot"]) {
      expect(ui.bar.querySelector(slot)?.hasAttribute("inert")).toBe(true);
    }
  });

  it("gives up the focus it held when the grant takes effect", () => {
    const ui = mount();
    ui.app.accept(readOf("coinflip-idle"), "poll");
    const bar = ui.host.querySelector<HTMLElement>(".se-bar");
    bar?.focus();
    ui.app.hud(GRANT);
    expect(document.activeElement).not.toBe(bar);
  });

  it("starts a round on Space again once the grant ends", () => {
    const ui = granted();
    // oxlint-disable-next-line unicorn/no-useless-undefined -- `undefined` is how the grant ends
    ui.app.hud(undefined);
    ui.bar.focus();
    space(ui.bar);
    expect(ui.started).toHaveLength(1);
  });
});
