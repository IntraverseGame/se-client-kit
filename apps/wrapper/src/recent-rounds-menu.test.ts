// W-100 (RFC-011 section H), with overlapping book rounds: the menu's "Recent
// rounds" is an accordion, closed whenever the menu opens, so its list takes
// one row of the menu; and the start control reads "Play" beside a result, not
// "Play again", as the rounds run side by side.

import { readFileSync } from "node:fs";

import { afterEach, describe, expect, it, vi } from "vitest";

import { mount } from "./fixtures/app.ts";
import { openMenu } from "./fixtures/delegation-ui.ts";
import { snapshotVector } from "./fixtures/vectors.ts";
import { messagesFor } from "./messages.ts";
import type { RoundCheck, SnapshotInput } from "./round-input.ts";
import type { OverlapView, SeedView } from "./view-options.ts";

const m = messagesFor("en").messages;

const WON = snapshotVector("book-playback-won-rtp");
const ROUND_A = "01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c01";
const ROUND_B = "01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c02";
const READY: RoundCheck = {
  verdict: "ready",
  outOfSync: false,
  cashOutOffered: false,
};
// Read with line feeds, as a checkout with CRLF endings has them.
const stylesheet = readFileSync(
  `${import.meta.dirname}/styles.css`,
  "utf8",
).replaceAll("\r\n", "\n");
const listRule = /\.se-recent__list\s*\{[^}]*\}/u.exec(stylesheet)?.[0] ?? "";

/** A book round of `WON`'s session, `starting`, with id `roundId`. */
const starting = (roundId: string): SnapshotInput => {
  const { payout: _payout, ...rest } = WON;
  return { ...rest, roundId, status: "starting", version: 3 };
};

/** The UI showing `snapshot`, its start offered, and `overlap` if any. */
const shown = (
  snapshot: SnapshotInput,
  overlap?: OverlapView,
  seed?: SeedView,
) => {
  const ui = mount();
  ui.app.connect({
    readSnapshot: () => new Promise(() => {}),
    intents: { start: () => {}, ...(seed === undefined ? {} : { seed }) },
  });
  ui.app.accept({ kind: "snapshot", snapshot, check: READY }, "poll");
  ui.app.overlap(overlap);
  return ui;
};

const view = (more: Partial<OverlapView> = {}): OverlapView => ({
  full: false,
  fullForFree: false,
  recent: () => [],
  ...more,
});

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

const seedField = (host: HTMLElement): HTMLInputElement => {
  const input = host.querySelector<HTMLInputElement>("input#se-seed");
  if (input === null) throw new Error("no seed field");
  return input;
};

/** A seed view with none set: the field reads empty (W-83). */
const noSeed: SeedView = {
  pending: () => [].at(0),
  set: () => true,
};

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

describe("the seed typed while the menu is built again (W-83, W-100)", () => {
  it("is handed to the new field, which keeps the focus, and is still unsaved", async () => {
    const ui = shown(
      starting(ROUND_B),
      view({ recent: () => [ROUND_A] }),
      noSeed,
    );
    openMenu(ui.host);
    const field = seedField(ui.host);
    field.focus();
    field.value = "my-lu";
    field.dispatchEvent(new Event("input"));
    ui.app.overlap(view({ recent: () => [ROUND_B, ROUND_A] }));
    await ui.settle();
    const again = seedField(ui.host);
    expect(again).not.toBe(field);
    expect(again.value).toBe("my-lu");
    expect(document.activeElement).toBe(again);
    expect(ui.host.querySelector("#se-seed-note")?.textContent).toBe(
      m["seed.unsaved"],
    );
  });

  it("is forgotten when the menu is opened again", async () => {
    const ui = shown(
      starting(ROUND_B),
      view({ recent: () => [ROUND_A] }),
      noSeed,
    );
    openMenu(ui.host);
    const field = seedField(ui.host);
    field.value = "not set";
    field.dispatchEvent(new Event("input"));
    ui.host.querySelector<HTMLButtonElement>(".se-menu-button")?.click();
    await ui.settle();
    openMenu(ui.host);
    expect(seedField(ui.host).value).toBe("");
  });
});
