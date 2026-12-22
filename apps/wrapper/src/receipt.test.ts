// T-30, the round receipt (W-59, W-39, W-40): one chip at the end of the status line whose visible label is
// short words without the round id, with a chevron; whose accessible name says
// the full id with Q1's words; and whose popover holds the round id, its copy
// control, and the verify link after an end only. The popover closes on
// Escape (the focus back on the chip), on a click outside it, when the page
// loses the focus (a click in the game's frame), and on a scroll.

import { describe, expect, it } from "vitest";

import { receiptLabel, receiptName } from "./fairness-view.ts";
import type { ChipPlan } from "./fairness.ts";
import { linkNamed, mount, openReceipt } from "./fixtures/app.ts";
import { HELD } from "./fixtures/screen.ts";
import { snapshotVector } from "./fixtures/vectors.ts";
import { messagesFor } from "./messages.ts";

const m = messagesFor("en").messages;

const ROUND_ID = String(snapshotVector("coinflip-won").roundId);

/** A plan of `kind`, ended or not. */
const plan = (kind: ChipPlan["kind"], ended: boolean): ChipPlan => ({
  kind,
  ...(ended ? { endedRoundId: ROUND_ID } : {}),
});

/** The UI after one read of the vector `name`, with `HELD`'s checks. */
const after = (name: string) => {
  const ui = mount();
  ui.app.accept(
    { kind: "snapshot", snapshot: snapshotVector(name), check: HELD },
    "poll",
  );
  return ui;
};

const chipOf = (host: HTMLElement): HTMLButtonElement => {
  const chip = host.querySelector<HTMLButtonElement>(".se-receipt");
  if (chip === null) throw new Error("no receipt");
  return chip;
};

const panelOf = (host: HTMLElement): HTMLElement => {
  const panel = host.querySelector<HTMLElement>(".se-chip-anchor .se-popover");
  if (panel === null) throw new Error("no panel");
  return panel;
};

describe("the receipt's label (T-30)", () => {
  // The visible label leads the name (WCAG 2.5.3): only Fairness is not
  // already the start of Q1's words.
  const open = m["chip.openLabel"];
  it.each([
    [
      "how",
      m["receipt.fairness"],
      `${m["receipt.fairness"]}. ${m["chip.how"]}: ${open}`,
    ],
    ["checking", m["receipt.checking"], `${m["chip.checking"]}: ${open}`],
    ["checked", m["receipt.checked"], `${m["chip.checked"]}: ${open}`],
    [
      "not-verified",
      m["chip.notVerified"],
      `${m["chip.notVerified"]}: ${open}`,
    ],
  ] as const)(
    "reads short words before a round ends, and Q1's in its name: %s",
    (kind, words, name) => {
      expect(receiptLabel(m, plan(kind, false))).toBe(words);
      expect(receiptName(m, plan(kind, false))).toBe(name);
    },
  );

  it.each([
    ["how", m["receipt.fairness"]],
    ["checking", m["receipt.checking"]],
    ["checked", m["receipt.checked"]],
    ["not-verified", m["chip.notVerified"]],
  ] as const)(
    "keeps the label without the round id once the round has ended: %s",
    (kind, words) => {
      expect(receiptLabel(m, plan(kind, true))).toBe(words);
      expect(receiptName(m, plan(kind, true))).toContain(ROUND_ID);
      expect(receiptName(m, plan(kind, true))).toContain(
        m["receipt.openEnded"],
      );
    },
  );

  it("says the return to player it shows in its name (WCAG 2.5.3)", () => {
    const shown = { ...plan("checked", false), rtp: "96.00" };
    expect(receiptName(m, shown)).toBe(
      `${m["chip.checked"]}: ${m["chip.openLabel"]}. ${m["label.rtpShort"]} 96.00%`,
    );
  });

  it.each([
    ["the default bar's pills", {}, true],
    ["the vertical controller", { controller: "vertical" }, true],
    ["the split controller", { controller: "split" }, false],
  ] as const)(
    "names the return to player only where the chip draws it: %s (W-57, W-104)",
    (_name, asks, drawn) => {
      const ui = mount();
      ui.app.gameAwaited();
      ui.app.gameCapable([], asks);
      ui.app.accept(
        {
          kind: "snapshot",
          snapshot: snapshotVector("book-playback-won-rtp"),
          check: HELD,
        },
        "poll",
      );
      const name = String(chipOf(ui.host).getAttribute("aria-label"));
      expect(name.includes(`${m["label.rtpShort"]} `)).toBe(drawn);
    },
  );

  it("keeps a chevron in every state, and the label in the bar", () => {
    const ui = after("coinflip-won");
    expect(chipOf(ui.host).querySelector(".se-glyph--chevron")).not.toBeNull();
    expect(chipOf(ui.host).textContent).toBe(m["receipt.checking"]);
    const idle = after("coinflip-idle");
    expect(chipOf(idle.host).textContent).toBe(m["receipt.fairness"]);
    expect(
      chipOf(idle.host).querySelector(".se-glyph--chevron"),
    ).not.toBeNull();
  });

  it("keeps a slot of its own in the ledger, the last in its order, right before the status slot", () => {
    const ui = after("coinflip-won");
    const slot = chipOf(ui.host).closest(".se-chip-anchor")?.parentElement;
    expect(slot?.classList.contains("se-proof-slot")).toBe(true);
    expect(slot?.parentElement?.classList.contains("se-ledger")).toBe(true);
    expect(slot?.nextElementSibling).toBeNull();
    expect(
      slot?.parentElement?.nextElementSibling?.classList.contains(
        "se-status-slot",
      ),
    ).toBe(true);
  });
});

describe("the receipt's popover (T-30)", () => {
  it("holds the round id, its copy control, and the verify link after an end only", () => {
    const live = after("coinflip-active");
    const panel = openReceipt(live.host);
    expect(panel?.querySelector(".se-receipt__id")).toBeNull();
    expect(linkNamed(live.host, m["action.verify"])).toBeUndefined();
    const ended = after("coinflip-won");
    openReceipt(ended.host);
    expect(
      panelOf(ended.host).querySelector(".se-receipt__id")?.textContent,
    ).toBe(ROUND_ID);
    const link = linkNamed(ended.host, m["action.verify"]);
    expect(link?.getAttribute("href")).toBe(
      `https://verify.example/rounds/${ROUND_ID}`,
    );
    expect(link?.getAttribute("rel")).toBe("noopener noreferrer");
    expect(panelOf(ended.host).textContent).toContain(m["action.copyRoundId"]);
  });

  it("closes on Escape and gives the focus back to the chip; it traps none", () => {
    const ui = after("coinflip-won");
    const chip = chipOf(ui.host);
    chip.focus();
    chip.click();
    expect(chip.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(chip);
    panelOf(ui.host).dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    expect(panelOf(ui.host).hidden).toBe(true);
    expect(document.activeElement).toBe(chip);
  });

  it("closes on a click outside it, and keeps open on a click inside it", () => {
    const ui = after("coinflip-won");
    const chip = chipOf(ui.host);
    chip.click();
    panelOf(ui.host).dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true }),
    );
    expect(chip.getAttribute("aria-expanded")).toBe("true");
    ui.host
      .querySelector(".se-stage")
      ?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    expect(chip.getAttribute("aria-expanded")).toBe("false");
    expect(panelOf(ui.host).hidden).toBe(true);
  });

  it("closes when the page loses the focus: a click in the game's frame", () => {
    const ui = after("coinflip-won");
    const chip = chipOf(ui.host);
    chip.click();
    globalThis.dispatchEvent(new FocusEvent("blur"));
    expect(chip.getAttribute("aria-expanded")).toBe("false");
  });

  it("re-places the open panel beside its chip on a scroll (Popover API)", () => {
    const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
    proto["showPopover"] = (): void => undefined;
    proto["hidePopover"] = (): void => undefined;
    try {
      const ui = after("coinflip-won");
      const chip = chipOf(ui.host);
      let top = 500;
      chip.getBoundingClientRect = (): DOMRect =>
        ({ top, left: 20, right: 140, bottom: top + 30 }) as DOMRect;
      chip.click();
      const panel = panelOf(ui.host);
      const bottom = (): string =>
        panel.style.getPropertyValue("--se-pop-bottom");
      expect(bottom()).toBe(`${String(globalThis.innerHeight - 500 + 10)}px`);
      top = 450;
      document.dispatchEvent(new Event("scroll"));
      expect(bottom()).toBe(`${String(globalThis.innerHeight - 450 + 10)}px`);
      expect(chip.getAttribute("aria-expanded")).toBe("true");
    } finally {
      delete proto["showPopover"];
      delete proto["hidePopover"];
    }
  });

  it("opens the panel under its chip where there is more room under it (W-104)", () => {
    const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
    proto["showPopover"] = (): void => undefined;
    proto["hidePopover"] = (): void => undefined;
    try {
      const ui = after("coinflip-won");
      const chip = chipOf(ui.host);
      let top = 100;
      chip.getBoundingClientRect = (): DOMRect =>
        ({ top, left: 20, right: 140, bottom: top + 30 }) as DOMRect;
      chip.click();
      const panel = panelOf(ui.host);
      const value = (name: string): string =>
        panel.style.getPropertyValue(name);
      // Under the chip, by its gap, with the room under it less the margin.
      expect(value("--se-pop-top")).toBe("140px");
      expect(value("--se-pop-bottom")).toBe("auto");
      expect(value("--se-pop-max")).toBe(
        `${String(globalThis.innerHeight - 130 - 10 - 8)}px`,
      );
      // Scrolled to the lower half, it opens above its chip again.
      top = globalThis.innerHeight - 100;
      document.dispatchEvent(new Event("scroll"));
      expect(value("--se-pop-top")).toBe("");
      expect(value("--se-pop-max")).toBe("");
      expect(value("--se-pop-bottom")).toBe("110px");
    } finally {
      delete proto["showPopover"];
      delete proto["hidePopover"];
    }
  });

  it("stays open on a scroll, which only moves it with its chip", () => {
    const ui = after("coinflip-won");
    const chip = chipOf(ui.host);
    chip.click();
    // Placing its verify link into view scrolls: the panel must stay.
    document.dispatchEvent(new Event("scroll"));
    expect(chip.getAttribute("aria-expanded")).toBe("true");
    expect(panelOf(ui.host).hidden).toBe(false);
  });
});
