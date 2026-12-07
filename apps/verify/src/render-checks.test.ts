// @vitest-environment jsdom
// VT-22 (specs/verify-page/the-look.md, V-30 and V-31): the checks as rows that
// open, the reason and the development indicator outside the panel, and the
// status badge's glyph, word, and text alternative.

import { describe, expect, it } from "vitest";

import { CHECK_TITLES, type CheckResult } from "./check-result.ts";
import { checks, HASH, OTHER_HASH, report } from "./fixtures/page.ts";
import { failing, headingOf, mount } from "./fixtures/render.ts";
import { MESSAGES as M, type MessageKey } from "./messages.ts";

const bare = (
  id: CheckResult["id"],
  status: CheckResult["status"],
  extra: Partial<CheckResult> = {},
): CheckResult => ({
  id,
  title: CHECK_TITLES[id],
  status,
  comparisons: [],
  ...extra,
});

const UNVERIFIED = bare(6, "unverified", {
  note: "No endpoint answered.",
  degraded: true,
  details: [{ label: "endpoint 1", value: "no answer" }],
});

const shown = (...replace: readonly CheckResult[]) => {
  const ui = mount();
  ui.show({
    kind: "report",
    report: report(
      { kind: "mismatch", failed: [5] },
      { checks: checks(...replace) },
    ),
  });
  const row = (id: number): Element => {
    const item = ui.host.querySelectorAll("ol.vp-checks > li")[id - 1];
    if (item === undefined) throw new Error(`no row ${String(id)}`);
    return item;
  };
  return { ui, row };
};

const toggleOf = (item: Element): HTMLButtonElement => {
  const button = item.querySelector<HTMLButtonElement>("h3 > button");
  if (button === null) throw new Error("no toggle");
  return button;
};

const panelOf = (item: Element): HTMLElement => {
  const id = toggleOf(item).getAttribute("aria-controls") ?? "";
  const panel = item.querySelector<HTMLElement>(`#${id}`);
  if (panel === null) throw new Error("no panel");
  return panel;
};

const stateOf = (item: Element) => ({
  expanded: toggleOf(item).getAttribute("aria-expanded"),
  hidden: panelOf(item).hasAttribute("hidden"),
  chevron: toggleOf(item).querySelector('[aria-hidden="true"]')?.textContent,
});

const CLOSED = { expanded: "false", hidden: true, chevron: "▾" };
const OPEN = { expanded: "true", hidden: false, chevron: "▴" };

describe("a check's disclosure (V-30)", () => {
  it("keeps a passing check closed and in the DOM, and opens a failing and an unverified one", () => {
    const { row } = shown(failing(5), UNVERIFIED);
    expect(stateOf(row(1))).toEqual(CLOSED);
    expect(panelOf(row(1)).textContent).toContain(HASH);
    expect(stateOf(row(5))).toEqual(OPEN);
    expect(stateOf(row(6))).toEqual(OPEN);
  });

  it("toggles on activation without moving the focus", () => {
    const { row } = shown();
    const outside = document.createElement("button");
    document.body.append(outside);
    outside.focus();
    toggleOf(row(1)).click();
    expect(stateOf(row(1))).toEqual(OPEN);
    toggleOf(row(1)).click();
    expect(stateOf(row(1))).toEqual(CLOSED);
    expect(document.activeElement).toBe(outside);
    expect(toggleOf(row(1)).type).toBe("button");
  });

  it("gives a check with no detail no button and no chevron", () => {
    const { row } = shown(bare(5, "not-checked", { note: "It waits." }));
    expect(row(5).querySelectorAll("button, [aria-expanded]")).toHaveLength(0);
    expect(row(5).textContent).not.toMatch(/[▾▴]/u);
    expect(headingOf(row(5))).toBe(
      `5. Commitment and reveal: ${M["check.notChecked"]}`,
    );
  });

  it("shows the reason and the development indicator outside the panel", () => {
    const { ui, row } = shown(UNVERIFIED);
    const panel = panelOf(row(6));
    expect(row(6).textContent).toContain("No endpoint answered.");
    expect(panel.textContent).not.toContain("No endpoint answered.");
    expect(row(6).textContent).toContain(M["check.degraded"]);
    expect(panel.textContent).not.toContain(M["check.degraded"]);
    expect(ui.host.querySelectorAll(".vp-degraded")).toHaveLength(1);
    expect(row(6).querySelectorAll(".vp-degraded button")).toHaveLength(0);
    expect(ui.host.querySelector(".vp-verdict")?.textContent).not.toContain(
      M["check.degraded"],
    );
  });

  it("marks the evidence of a mismatch, with the comparison's word", () => {
    const { row } = shown(failing(5));
    const comparison = row(5).querySelector(".vp-comparison");
    expect(
      comparison?.querySelector(".vp-comparison__name")?.textContent,
    ).toContain(M["check.mismatch"]);
    const differing = row(5).querySelectorAll(".vp-differs");
    expect(differing).toHaveLength(1);
    expect(differing[0]?.textContent).toContain(OTHER_HASH);
    expect(shown().row(1).querySelectorAll(".vp-differs")).toHaveLength(0);
  });

  it("keeps the page's titles and numbers, and shows no running badge", () => {
    const ui = mount();
    ui.show({
      kind: "report",
      report: report(
        { kind: "matches" },
        {
          checks: [
            bare(1, "matches"),
            bare(10, "matches"),
            bare(11, "matches"),
          ],
        },
      ),
    });
    expect(
      Array.from(ui.host.querySelectorAll("ol.vp-checks > li"), li =>
        headingOf(li),
      ),
    ).toEqual([
      "1. Round id: matches",
      "10. Signed actions: matches",
      "11. Signed start: matches",
    ]);
    ui.show({ kind: "loading", roundId: report({ kind: "matches" }).roundId });
    expect(ui.host.querySelectorAll(".vp-badge, .vp-checks")).toHaveLength(0);
  });
});

const BADGES: readonly (readonly [
  CheckResult["status"],
  string,
  MessageKey,
  MessageKey,
])[] = [
  ["matches", "✓", "icon.matches", "check.matches"],
  ["mismatch", "✕", "icon.mismatch", "check.mismatch"],
  ["unverified", "!", "icon.unverified", "check.unverified"],
  ["not-checked", "–", "icon.notChecked", "check.notChecked"],
  ["not-applicable", "–", "icon.notApplicable", "check.notApplicable"],
];

describe("the status badge (V-31)", () => {
  it.each(BADGES)("%s: a glyph, its label, and a word", (status, ...badge) => {
    const [glyph, label, word] = badge;
    const { row } = shown(bare(5, status));
    const pill = row(5).querySelector("h3 .vp-badge");
    expect(pill?.classList.contains(`vp-badge--${status}`)).toBe(true);
    const image = pill?.querySelector('[role="img"]');
    expect(image?.textContent).toBe(glyph);
    expect(image?.getAttribute("aria-label")).toBe(M[label]);
    expect(pill?.textContent).toBe(`${glyph}${M[word]}`);
    expect(row(5).querySelector(".vp-badge--matches") !== null).toBe(
      status === "matches",
    );
  });

  it("names the new label for a check that does not apply", () => {
    expect(M["icon.notApplicable"]).toBe("Does not apply");
  });
});
