// W-100 (RFC-011 section H), with overlapping book rounds: the menu's "Recent
// rounds" is an accordion, closed whenever the menu opens, so its list takes
// one row of the menu; and the start control reads "Play" beside a result, not
// "Play again", as the rounds run side by side.

import { readFileSync } from "node:fs";

import { afterEach, describe, expect, it, vi } from "vitest";

import { openMenu } from "./fixtures/delegation-ui.ts";
import {
  ROUND_A,
  ROUND_B,
  WON,
  shown,
  starting,
  view,
} from "./fixtures/recent-rounds.ts";
import { messagesFor } from "./messages.ts";

const m = messagesFor("en").messages;

// Read with line feeds, as a checkout with CRLF endings has them.
const stylesheet = readFileSync(
  `${import.meta.dirname}/styles.css`,
  "utf8",
).replaceAll("\r\n", "\n");
const listRule = /\.se-recent__list\s*\{[^}]*\}/u.exec(stylesheet)?.[0] ?? "";

const section = (panel: HTMLElement): HTMLDetailsElement => {
  const details = panel.querySelector<HTMLDetailsElement>("details.se-recent");
  if (details === null) throw new Error("no recent rounds section");
  return details;
};

/** As the player's click on the summary does: `open`, then its `toggle`. */
const setOpen = (details: HTMLDetailsElement, on: boolean): void => {
  details.open = on;
  details.dispatchEvent(new Event("toggle"));
};

const startLabel = (host: HTMLElement): string | null | undefined =>
  host.querySelector(".se-start__label")?.textContent;

const focusKeyOf = (element: Element | null): string | undefined =>
  element instanceof HTMLElement ? element.dataset["focusKey"] : undefined;

/** The id of round number `n` (a UUID-shaped one). */
const roundId = (n: number): string =>
  `01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c${String(n)}`;

/** `count` round ids, newest first, the newest numbered `last`. */
const roundIds = (last: number, count: number): string[] =>
  Array.from({ length: count }, (_, index) => roundId(last - index));

afterEach(() => {
  Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
});

describe("the menu's recent rounds are an accordion (W-100)", () => {
  it("is one closed row with the count, so the list takes none of the menu's room", () => {
    const { host } = shown(
      starting(ROUND_B),
      view({ recent: () => [ROUND_A, ROUND_B] }),
    );
    const details = section(openMenu(host));
    expect(details.open).toBe(false);
    const summary = details.querySelector("summary");
    expect(summary?.querySelector(".se-recent__title")?.textContent).toBe(
      m["menu.recentRounds"],
    );
    expect(summary?.querySelector(".se-recent__count")?.textContent).toBe("2");
    expect(summary?.dataset["focusKey"]).toBe("recent-toggle");
  });

  it("says there are none, with no count, when no round has ended", () => {
    const { host } = shown(starting(ROUND_A), view());
    const details = section(openMenu(host));
    expect(details.querySelector(".se-recent__count")).toBeNull();
    expect(details.querySelector("p")?.textContent).toBe(m["menu.recentNone"]);
  });

  it("stays as the player left it while the menu is built again", async () => {
    const ui = shown(starting(ROUND_B), view({ recent: () => [ROUND_A] }));
    setOpen(section(openMenu(ui.host)), true);
    // A round ends while the menu is open: the list grows, the menu is built
    // again, and the section is still open.
    ui.app.overlap(view({ recent: () => [ROUND_B, ROUND_A] }));
    await ui.settle();
    const details = section(ui.host);
    expect(details.querySelectorAll(".se-recent__list li")).toHaveLength(2);
    expect(details.open).toBe(true);
  });

  it("keeps the focus on its summary when a round ends and the menu is built again", async () => {
    const ui = shown(starting(ROUND_B), view({ recent: () => [ROUND_A] }));
    const summary = section(openMenu(ui.host)).querySelector("summary");
    summary?.focus();
    expect(document.activeElement).toBe(summary);
    ui.app.overlap(view({ recent: () => [ROUND_B, ROUND_A] }));
    await ui.settle();
    // A new element, the same key: the focus did not fall to the body.
    const again = section(ui.host).querySelector("summary");
    expect(again).not.toBe(summary);
    expect(document.activeElement).toBe(again);
    expect(again?.dataset["focusKey"]).toBe("recent-toggle");
  });

  it("keeps the focus on the same round's control when a round ends and the list shifts", async () => {
    const ui = shown(starting(ROUND_B), view({ recent: () => [ROUND_A] }));
    const first = section(openMenu(ui.host));
    setOpen(first, true);
    first
      .querySelector<HTMLElement>(`[data-focus-key="recent-copy-${ROUND_A}"]`)
      ?.focus();
    // Round B ends: it takes the first row, and round A moves down one.
    ui.app.overlap(view({ recent: () => [ROUND_B, ROUND_A] }));
    await ui.settle();
    const focused = document.activeElement;
    expect(focusKeyOf(focused)).toBe(`recent-copy-${ROUND_A}`);
    expect(
      focused?.closest("li")?.querySelector<HTMLElement>(".se-recent__id")
        ?.title,
    ).toBe(ROUND_A);
  });

  it("moves the focus to the section's summary when its round leaves the list, not to the page", async () => {
    // The list holds the ten latest rounds: round 21 ends, and round 11, the
    // oldest of the ten, drops off.
    const ui = shown(
      starting(ROUND_B),
      view({ recent: () => roundIds(20, 10) }),
    );
    const first = section(openMenu(ui.host));
    setOpen(first, true);
    const oldest = roundId(11);
    first
      .querySelector<HTMLElement>(`[data-focus-key="recent-copy-${oldest}"]`)
      ?.focus();
    expect(focusKeyOf(document.activeElement)).toBe(`recent-copy-${oldest}`);
    ui.app.overlap(view({ recent: () => roundIds(21, 10) }));
    await ui.settle();
    const again = section(ui.host);
    expect(
      again.querySelector(`[data-focus-key="recent-copy-${oldest}"]`),
    ).toBe(null);
    expect(document.activeElement).toBe(again.querySelector("summary"));
    expect(focusKeyOf(document.activeElement)).toBe("recent-toggle");
  });

  it("keeps what the player opened when the menu is built before the section's toggle event, and ignores that event once its row is replaced", async () => {
    const ui = shown(starting(ROUND_B), view({ recent: () => [ROUND_A] }));
    const first = section(openMenu(ui.host));
    // The click flips `open`; the `toggle` event is a task that comes later.
    first.open = true;
    ui.app.overlap(view({ recent: () => [ROUND_B, ROUND_A] }));
    await ui.settle();
    const second = section(ui.host);
    expect(second).not.toBe(first);
    expect(second.open).toBe(true);
    // The player closes the new row; the replaced row's late event is dropped.
    setOpen(second, false);
    first.dispatchEvent(new Event("toggle"));
    ui.app.overlap(view({ recent: () => [ROUND_A, ROUND_B] }));
    await ui.settle();
    expect(section(ui.host).open).toBe(false);
  });

  it("brings the control that kept the focus into view in the rebuilt list", async () => {
    const reveal = vi.fn<(options: ScrollIntoViewOptions) => void>();
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: reveal,
    });
    const ui = shown(starting(ROUND_B), view({ recent: () => [ROUND_A] }));
    const first = section(openMenu(ui.host));
    setOpen(first, true);
    first
      .querySelector<HTMLElement>(`[data-focus-key="recent-copy-${ROUND_A}"]`)
      ?.focus();
    reveal.mockClear();
    ui.app.overlap(view({ recent: () => [ROUND_B, ROUND_A] }));
    await ui.settle();
    expect(reveal).toHaveBeenCalledWith({ block: "nearest" });
    expect(reveal.mock.contexts.at(-1)).toBe(document.activeElement);
  });

  it("makes each row's id and keys from the round id, safe whatever it holds", () => {
    const odd = 'a "b" c';
    const ui = shown(starting(ROUND_B), view({ recent: () => [odd] }));
    const row = section(openMenu(ui.host)).querySelector("li");
    expect(row?.querySelector(".se-recent__id")?.id).toMatch(/^[\w-]+$/u);
    expect(row?.querySelector("button")?.dataset["focusKey"]).toMatch(
      /^recent-copy-[\w-]+$/u,
    );
  });

  it("is closed again the next time the menu opens", () => {
    const ui = shown(starting(ROUND_B), view({ recent: () => [ROUND_A] }));
    setOpen(section(openMenu(ui.host)), true);
    expect(section(openMenu(ui.host)).open).toBe(false);
  });

  it("scrolls its list within a bounded height, so it never takes the menu's room", () => {
    expect(listRule).toMatch(
      /max-height: calc\(\d+(\.\d+)? \* var\(--ds-control-h\)\)/u,
    );
    expect(listRule).toContain("overflow-y: auto");
  });
});

describe("the start control beside a result (W-100, W-57)", () => {
  it("reads 'Play', not 'Play again', as the rounds run side by side", () => {
    expect(startLabel(shown(WON, view()).host)).toBe(m["action.play"]);
  });

  it("reads 'Play again' without the capability", () => {
    expect(startLabel(shown(WON).host)).toBe(m["action.playAgain"]);
  });

  it("is still 'Place bet' while a round plays", () => {
    expect(startLabel(shown(starting(ROUND_A), view()).host)).toBe(
      m["action.placeBet"],
    );
  });
});
