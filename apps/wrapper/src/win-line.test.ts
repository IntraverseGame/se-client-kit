// The default bar's win line (W-57): in the pills a result's payout stands
// under the balance in the ledger pill, not in the status pill, "–" before any
// result and for a result with no payout to show, and the last payout stays
// there until the next result replaces it. A controller the game named keeps
// the payout in its status line, whichever bar first drew it (W-104). The
// alert is an accordion whose folded detail stays in the alert region.

import { describe, expect, it } from "vitest";

import { markOverflow } from "./bar-slots.ts";
import { mount } from "./fixtures/app.ts";
import { problemVector, snapshotVector } from "./fixtures/vectors.ts";
import { messagesFor } from "./messages.ts";
import { keepAlertOpen } from "./state-views.ts";

const m = messagesFor("en").messages;

// The vector's book round at version 3, paying €1.94.
const { payout: _payout, ...idle } = snapshotVector("book-playback-won-rtp");
const won = snapshotVector("book-playback-won-rtp");

const winLine = (host: HTMLElement): string | null | undefined =>
  host.querySelector(".se-ledger .se-win .se-field__value")?.textContent;

const statusAmount = (host: HTMLElement): string | null | undefined =>
  host.querySelector(".se-status .se-amount")?.textContent;

describe("the pills' win line (W-57)", () => {
  it("shows – before a result, then the last payout until the next", () => {
    const ui = mount();
    const snapshot = { ...idle, status: "idle", version: 2 } as const;
    ui.app.accept({ kind: "snapshot", snapshot }, "poll");
    expect(winLine(ui.host)).toBe("–");

    ui.app.accept({ kind: "snapshot", snapshot: won }, "poll");
    expect(winLine(ui.host)).toBe("+1.94 EUR");
    // The shown result's own: the heading's description names it, and the
    // status pill holds no amount of its own.
    expect(ui.host.querySelector("#se-result-payout")?.className).toBe(
      "se-field se-win",
    );
    expect(ui.host.querySelector(".se-status .se-amount")).toBeNull();

    const next = { ...idle, status: "idle", version: 4 } as const;
    ui.app.accept({ kind: "snapshot", snapshot: next }, "poll");
    expect(winLine(ui.host)).toBe("+1.94 EUR");
    expect(ui.host.querySelector("#se-result-payout")).toBeNull();
  });

  it("clears to – for a result whose payout is unknown", () => {
    const ui = mount();
    ui.app.accept({ kind: "snapshot", snapshot: won }, "poll");
    expect(winLine(ui.host)).toBe("+1.94 EUR");
    const settled = { ...idle, status: "won", version: 5 } as const;
    ui.app.accept({ kind: "snapshot", snapshot: settled }, "poll");
    expect(winLine(ui.host)).toBe("–");
  });
});

describe("a controller the game named (W-104)", () => {
  it("keeps the payout in its status line, with no win line", () => {
    const ui = mount();
    ui.app.gameAwaited();
    ui.app.gameCapable([], { controller: "vertical" });
    ui.app.accept({ kind: "snapshot", snapshot: won }, "poll");
    expect(statusAmount(ui.host)).toBe(`${m["label.payout"]} +1.94 EUR`);
    expect(ui.host.querySelector(".se-win")).toBeNull();
  });

  it("draws the payout again when the bar turns from the pills into it", () => {
    const ui = mount();
    ui.app.accept({ kind: "snapshot", snapshot: won }, "poll");
    expect(statusAmount(ui.host)).toBeUndefined();
    ui.app.gameAwaited();
    ui.app.gameCapable([], { controller: "split" });
    expect(statusAmount(ui.host)).toBe(`${m["label.payout"]} +1.94 EUR`);
  });
});

/** A problem's alert over an idle round, in the pills or a named controller. */
const alerted = (controller?: "vertical") => {
  const ui = mount();
  if (controller !== undefined) {
    ui.app.gameAwaited();
    ui.app.gameCapable([], { controller });
  }
  ui.app.accept(
    { kind: "snapshot", snapshot: snapshotVector("coinflip-idle") },
    "poll",
  );
  ui.app.accept(
    { kind: "problem", problem: problemVector("problem-insufficient-funds") },
    "poll",
  );
  return ui;
};

describe("the alert (W-57)", () => {
  it("folds its detail behind a toggle that stays in the alert region", () => {
    const ui = alerted();
    const region = ui.host.querySelector('[role="alert"]');
    const toggle = region?.querySelector(".se-alert__toggle");
    expect(toggle?.getAttribute("aria-expanded")).toBe("false");
    expect(toggle?.getAttribute("aria-label")).toBe(m["action.alertDetails"]);
    // Folded, the detail is still in the region, so it is announced.
    expect(region?.textContent).toContain(m["error.INSUFFICIENT_FUNDS"]);
    (toggle as HTMLButtonElement | null | undefined)?.click();
    expect(toggle?.getAttribute("aria-expanded")).toBe("true");
  });

  it("folds the same in a controller the game named", () => {
    const ui = alerted("vertical");
    expect(
      ui.host.querySelector(".se-alert__toggle")?.getAttribute("aria-expanded"),
    ).toBe("false");
  });

  it("starts another error folded, and draws the toggle last, after its action", () => {
    const ui = alerted();
    const line = ui.host.querySelector(".se-alert");
    const first = line?.querySelector<HTMLButtonElement>(".se-alert__toggle");
    // Last in the focus order, as it is drawn: after its action (the deposit).
    expect(line?.querySelector(".se-link")).not.toBeNull();
    expect(line?.lastElementChild).toBe(first);
    first?.click();
    expect(first?.getAttribute("aria-expanded")).toBe("true");
    ui.app.accept(
      {
        kind: "problem",
        problem: problemVector("problem-default-code-unavailable"),
      },
      "poll",
    );
    const toggle = line?.querySelector(".se-alert__toggle");
    expect(toggle).not.toBe(first);
    expect(toggle?.getAttribute("aria-expanded")).toBe("false");
  });

  it("keeps the alert the player opened open through a re-render of the same error", () => {
    const line = globalThis.document.createElement("div");
    const toggle = globalThis.document.createElement("button");
    toggle.className = "se-alert__toggle";
    toggle.setAttribute("aria-expanded", "false");
    line.append(toggle);
    line.dataset["openFor"] = "problem:A";
    keepAlertOpen(line, "problem:A");
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    keepAlertOpen(line, "problem:B");
    expect(line.dataset["openFor"]).toBeUndefined();
  });
});

describe("markOverflow (W-57)", () => {
  it("never makes a slot the stylesheet keeps unseen a tab stop", () => {
    const slot = globalThis.document.createElement("div");
    let seen = false;
    Object.defineProperties(slot, {
      scrollWidth: { value: 200 },
      clientWidth: { value: 100 },
      checkVisibility: { value: () => seen },
    });
    markOverflow(slot);
    expect(slot.hasAttribute("tabindex")).toBe(false);
    seen = true;
    markOverflow(slot);
    expect(slot.getAttribute("tabindex")).toBe("0");
  });
});
