// @vitest-environment jsdom
// VT-22 (specs/verify-page/the-look.md, V-27 to V-32): the page's shell, the
// verdict card of every state, the summary and its fingerprint, and the form.

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { bookEvidence, evidence, report, ROUND_ID } from "./fixtures/page.ts";
import { ALL_STATES, mount } from "./fixtures/render.ts";
import { MESSAGES as M, type MessageKey } from "./messages.ts";
import type { PageState } from "./page-state.ts";
import type { Verdict } from "./round-report.ts";
import { FIELD_ID } from "./view-parts.ts";

const FOOTER =
  "This page recomputes what it can in your browser and asks no one, SuperEngine included, whether the round was fair.";

const normalized = (node: Node | null | undefined): string =>
  String(node?.textContent).replaceAll(/\s+/gu, " ").trim();

const staticPage = (): Document =>
  new DOMParser().parseFromString(
    readFileSync(join(import.meta.dirname, "../index.html"), "utf8"),
    "text/html",
  );

describe("the page shell (V-27, V-32)", () => {
  it("has one header, one main holding the mount point, and one footer", () => {
    const page = staticPage();
    expect(page.querySelectorAll("header")).toHaveLength(1);
    expect(page.querySelectorAll("main")).toHaveLength(1);
    expect(page.querySelectorAll("footer")).toHaveLength(1);
    expect(page.querySelectorAll("main > #verify-root")).toHaveLength(1);
  });

  it("says the wordmark and the footer's line word for word, its one link the kit's source", () => {
    const page = staticPage();
    const header = [...page.querySelectorAll("header > *")].map(child =>
      normalized(child),
    );
    expect(header).toEqual([
      "SuperEngine verifier",
      "open source ↗ (opens in a new tab)",
    ]);
    expect(page.querySelector("header strong")?.textContent).toBe(
      "SuperEngine",
    );
    expect(normalized(page.querySelector("footer"))).toBe(FOOTER);
    // The one link: the public repository, in a new tab, with no opener and
    // no referrer, so the page's address (the round id) never leaves with it.
    const links = page.querySelectorAll("a");
    expect(links).toHaveLength(1);
    const source = page.querySelector("header > a");
    expect(source?.getAttribute("href")).toBe(
      "https://github.com/IntraverseGame/se-client-kit",
    );
    expect(source?.getAttribute("target")).toBe("_blank");
    expect(source?.getAttribute("rel")).toBe("noopener noreferrer");
    expect(source?.getAttribute("referrerpolicy")).toBe("no-referrer");
    expect(page.querySelectorAll("img, svg, style, [style]")).toHaveLength(0);
  });

  it("shows an information card without JavaScript", () => {
    const card = staticPage().querySelector("main > noscript > div");
    expect(card?.classList.contains("vp-verdict--info")).toBe(true);
    const glyph = card?.querySelector('[role="img"]');
    expect(glyph?.getAttribute("aria-label")).toBe(M["icon.info"]);
    expect(glyph?.textContent).toBe("i");
    expect(card?.querySelector("h1")?.textContent).toBe(M["form.heading"]);
    expect(normalized(card?.querySelector("p"))).toBe(
      "The verify page needs JavaScript to recompute a round.",
    );
  });
});

type Mark = readonly [tone: string, glyph: string, label: MessageKey];

const OK: Mark = ["ok", "✓", "icon.matches"];
const INFO: Mark = ["info", "i", "icon.info"];
const BUSY: Mark = ["busy", "", "icon.progress"];
const ERROR: Mark = ["bad", "!", "icon.error"];

const MARKS: Readonly<Record<string, Mark>> = {
  starting: BUSY,
  loading: BUSY,
  matches: OK,
  "not-ended": INFO,
  "unknown-kernel": INFO,
  "actions-not-checked": INFO,
  "payout-not-recomputed": INFO,
  "book-payout": INFO,
  "not-found": INFO,
  "config-error (invalid)": ERROR,
  "config-error (network or unreadable)": ERROR,
  mismatch: ["bad", "✕", "icon.mismatch"],
  "api-error": ERROR,
  unreachable: ERROR,
};

const CARDS = ALL_STATES.flatMap(([name, state]) => {
  const mark = MARKS[name];
  return mark === undefined ? [] : [[name, state, mark] as const];
});

describe("the verdict (V-28)", () => {
  it.each(CARDS)("%s: its card, glyph, and label", (_name, state, mark) => {
    const ui = mount();
    ui.show(state);
    const card = ui.host.querySelector(".vp-verdict");
    const glyph = card?.querySelector('.vp-mark [role="img"]');
    const [tone, text, label] = mark;
    expect(card?.querySelector("h1")?.getAttribute("tabindex")).toBe("-1");
    expect(card?.className).toBe(`vp-verdict vp-card vp-verdict--${tone}`);
    expect(glyph?.textContent).toBe(text);
    expect(glyph?.getAttribute("aria-label")).toBe(M[label]);
  });

  it("has a card for every state but the form", () => {
    expect(CARDS).toHaveLength(ALL_STATES.length - 1);
  });

  it("gives the form no card and no glyph", () => {
    const ui = mount();
    ui.show({ kind: "form", text: "", error: false });
    expect(ui.host.querySelector(".vp-verdict")?.className).toBe("vp-verdict");
    expect(ui.host.querySelectorAll('.vp-mark [role="img"]')).toHaveLength(0);
  });

  it.each(ALL_STATES)(
    "%s: the alert and the state's control are in the card",
    (_name, state, _heading, controls) => {
      const ui = mount();
      ui.show(state);
      expect(
        ui.host.querySelectorAll('.vp-verdict [role="alert"]'),
      ).toHaveLength(1);
      expect(
        Array.from(
          ui.host.querySelectorAll('.vp-verdict button[type="button"]'),
          button => button.textContent,
        ),
      ).toEqual(controls.filter(c => c !== M["form.submit"]));
    },
  );

  it.each(ALL_STATES)(
    "%s: no image or style, and no SVG but the disclosure chevron",
    (_name, state) => {
      const ui = mount();
      ui.show(state);
      expect(ui.host.querySelectorAll("img, style, [style]")).toHaveLength(0);
      const loose = [...ui.host.querySelectorAll("svg")].filter(
        svg => svg.closest(".vp-chevron") === null,
      );
      expect(loose).toEqual([]);
    },
  );
});

const labels = (host: HTMLElement): (string | null)[] =>
  Array.from(
    host.querySelector("dl.vp-card")?.querySelectorAll("dt") ?? [],
    dt => dt.textContent,
  );

const shownReport = (
  verdict: Verdict,
  overrides: Parameters<typeof report>[1] = {},
) => {
  const ui = mount();
  ui.show({ kind: "report", report: report(verdict, overrides) });
  return ui;
};

describe("the summary (V-29)", () => {
  it("adds the round id's Copy control and the kernel version", () => {
    const ui = shownReport({ kind: "matches" });
    expect(labels(ui.host)).toEqual([
      M["round.id"],
      M["round.shape"],
      M["round.result"],
      M["round.payoutFull"],
      M["round.kernelVersion"],
    ]);
    const id = ui.host.querySelector("dl.vp-card dd");
    expect(id?.querySelector("code.vp-mono")?.textContent).toBe(ROUND_ID);
    id?.querySelector<HTMLButtonElement>("button.vp-copy")?.click();
    expect(ui.actions.copy).toHaveBeenCalledWith(ROUND_ID);
  });

  it("adds no reason row to a voided round and no shape row to another shape", () => {
    const voided = shownReport(
      { kind: "not-recomputable", reason: "voided" },
      {
        evidence: evidence({
          status: "idle",
          closure: "voided",
          steps: [],
          terms: [
            { options: 3, losers: 1, next: [1] },
            { options: 3, losers: 1, next: [] },
          ],
        }),
      },
    );
    expect(labels(voided.host)).toEqual([
      M["round.id"],
      M["round.kernelVersion"],
    ]);
  });

  it("keeps a book round's own rows", () => {
    const ui = shownReport(
      { kind: "not-recomputable", reason: "book-payout" },
      { evidence: bookEvidence() },
    );
    expect(labels(ui.host)).toEqual([
      M["round.id"],
      M["round.shape"],
      `${M["round.result"]} (${M["round.asReported"]})`,
      `${M["round.payout"]} (${M["round.asReported"]})`,
      M["round.kernelVersion"],
    ]);
  });

  it.each([
    { kind: "loading", roundId: ROUND_ID },
    { kind: "not-found", roundId: ROUND_ID },
    { kind: "api-error", roundId: ROUND_ID },
  ] satisfies PageState[])("$kind: the round id row alone", state => {
    const ui = mount();
    ui.show(state);
    expect(labels(ui.host)).toEqual([M["round.id"]]);
    expect(ui.host.querySelectorAll(".vp-print")).toHaveLength(1);
  });
});

/** An id whose last 16 digits cross each of the fingerprint's boundaries. */
const BOUNDARY_ID = "01927c5e-8b3a-7f21-3478-bc0f3478bcff";

const bars = (host: HTMLElement): string[] =>
  [...host.querySelectorAll(".vp-print i")].map(bar => bar.className);

describe("the fingerprint (V-29)", () => {
  it("draws the last 16 digits as hidden bars of four heights", () => {
    const ui = mount();
    ui.show({ kind: "loading", roundId: BOUNDARY_ID });
    const print = ui.host.querySelector(".vp-print");
    expect(print?.getAttribute("aria-hidden")).toBe("true");
    expect(print?.textContent).toBe("");
    const [low, mid, high, full] = ["vp-h1", "vp-h2", "vp-h3", "vp-h4"];
    expect(bars(ui.host)).toEqual([
      low,
      mid,
      mid,
      high,
      high,
      full,
      low,
      full,
      low,
      mid,
      mid,
      high,
      high,
      full,
      full,
      full,
    ]);
  });

  it("is the same for the same id whatever the verdict", () => {
    const matching = bars(shownReport({ kind: "matches" }).host);
    expect(matching).toHaveLength(16);
    expect(bars(shownReport({ kind: "mismatch", failed: [5] }).host)).toEqual(
      matching,
    );
  });
});

describe("the form as today (V-32)", () => {
  it("keeps the hint beside the error, with no placeholder and no focus on load", () => {
    const ui = mount();
    ui.show({ kind: "form", text: "", error: false });
    expect(document.activeElement).toBe(document.body);
    ui.show({ kind: "form", text: "nope", error: true });
    const field = ui.host.querySelector(`#${FIELD_ID}`);
    expect(field?.hasAttribute("placeholder")).toBe(false);
    expect(field?.hasAttribute("autofocus")).toBe(false);
    expect(ui.text()).toContain(M["form.hint"]);
    expect(ui.text()).toContain(M["form.error"]);
    const glyph = ui.host.querySelector('.vp-field-error [role="img"]');
    expect(glyph?.textContent).toBe("!");
    expect(glyph?.getAttribute("aria-label")).toBe(M["icon.error"]);
  });
});
