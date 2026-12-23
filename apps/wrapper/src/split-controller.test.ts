// The split controller's look (W-104), the Wrapper's half: the start
// control carries a spin mark there and nowhere else, at rest and locked, its
// label still its name; and the stylesheet half: every rule inside the 62rem
// query, the start a ringed disc that shows its mark alone, the mark turning
// while a start is in flight, Turbo alone in the lower place beside the bet,
// its chip the vertical controller's speed mark, and over the game the ledger
// on the bar's glass and the round's controls on a thinner one. The browser row
// (`e2e/tests/t95-vertical-controller.spec.ts`) checks the layout.

import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { bookRead } from "./fixtures/autoplay-reads.ts";
import { snapshotRead } from "./fixtures/fake-session.ts";
import { type Wired, wired } from "./fixtures/wired.ts";

const SCOPE = '.se-main[data-controller="split"]';

const start = (ui: Wired): HTMLButtonElement | null =>
  ui.host.querySelector<HTMLButtonElement>(".se-start");

const marks = (ui: Wired): number =>
  start(ui)?.querySelectorAll(".se-glyph--spin").length ?? -1;

describe("the split controller's start control (W-104)", () => {
  it("carries a spin mark, its label still its name, and none in the default bar", async () => {
    const ui = await wired(fake => {
      fake.reads.push(bookRead());
    });
    expect(marks(ui)).toBe(0);
    ui.app.gameCapable([], { controller: "split" });
    expect(marks(ui)).toBe(1);
    // The mark is decoration: the label is the control's name still.
    expect(
      start(ui)?.querySelector(".se-glyph")?.getAttribute("aria-hidden"),
    ).toBe("true");
    expect(start(ui)?.textContent).toBe("Play");
    ui.app.gameCapable([]);
    expect(marks(ui)).toBe(0);
  });

  it("keeps the mark on the locked start while a round is in play", async () => {
    const ui = await wired(fake => {
      fake.reads.push(snapshotRead("coinflip-starting"));
    });
    ui.app.gameCapable([], { controller: "split" });
    const locked = ui.host.querySelector<HTMLButtonElement>(
      '.se-start[aria-busy="true"]',
    );
    expect(locked?.disabled).toBe(true);
    expect(locked?.querySelectorAll(".se-glyph--spin")).toHaveLength(1);
  });
});

describe("the split controller in the stylesheet (W-104)", () => {
  const stylesheet = readFileSync(
    `${import.meta.dirname}/styles.css`,
    "utf8",
  ).replaceAll("\r\n", "\n");
  const from = stylesheet.indexOf("The split controller (W-104)");
  const open = stylesheet.indexOf("@media", from);
  const block = stylesheet.slice(open, stylesheet.indexOf("\n}\n", open));
  const rule = (selector: string): string => {
    const at = block.indexOf(`${selector} {`);
    return at === -1 ? "" : block.slice(at, block.indexOf("}", at));
  };

  it("lays the two groups out from 62rem only", () => {
    expect(block.startsWith("@media (width >= 62rem) {")).toBe(true);
    expect(stylesheet.split(SCOPE).length).toBe(block.split(SCOPE).length);
  });

  it("puts Turbo in the lower place when Autoplay is not offered", () => {
    expect(
      rule(
        ".se-secondary-controls:has(.se-autoplay-slot:empty)\n    .se-turbo",
      ),
    ).toMatch(/grid-row: 2;/u);
  });

  it("shows Turbo's speed as the vertical controller's mark, never the bolt", () => {
    expect(rule(".se-turbo .se-switch-track::before")).toMatch(
      /clip-path: var\(--se-mark-normal\);/u,
    );
    expect(
      rule('.se-turbo[aria-checked="true"]\n    .se-switch-track::before'),
    ).toMatch(/clip-path: var\(--se-mark-fast\);/u);
    expect(rule(".se-turbo :is(.se-glyph, .se-switch-thumb)")).toMatch(
      /display: none;/u,
    );
    // On, the chip fills with the neutral colour, never the start's paper.
    expect(
      rule('.se-turbo[aria-checked="true"]\n    .se-switch-track'),
    ).toMatch(/background: var\(--se-muted\);/u);
  });

  it("keeps the ledger on the bar's glass over the game, and thins the round's controls", () => {
    const glass = rule(`${SCOPE}[data-bar="float"]`);
    expect(glass).toMatch(/--se-split-ledger: var\(--se-glass\);/u);
    expect(glass).toMatch(/brightness\(var\(--se-glass-dim\)\)/u);
    expect(glass).toMatch(/--se-split-face: var\(--se-split-glass\);/u);
    expect(glass).toMatch(/--se-split-disc: var\(--se-split-glass\);/u);
    expect(stylesheet).toContain("--se-split-glass: rgb(16 19 24 / 0.3);");
    // The pills, the stepper, and the disc; the ledger has its own.
    expect(block.split("backdrop-filter: var(--se-split-blur);")).toHaveLength(
      4,
    );
    expect(
      block.split("backdrop-filter: var(--se-split-ledger-blur);"),
    ).toHaveLength(2);
    // On the thin glass no label is muted: paper keeps 4.5:1 there.
    expect(
      rule(`${SCOPE}[data-bar="float"]\n    :is(.se-bet-slot, .se-start-slot)`),
    ).toMatch(/--se-muted: var\(--se-fg\);/u);
  });

  it("rings the disc in paper only while it can be pressed", () => {
    const disc = ".se-controls\n    :is(.se-start, .se-button--wide)";
    expect(rule(disc)).toMatch(/border-color: var\(--se-accent\);/u);
    expect(rule(`${disc}:is(:disabled, [aria-disabled="true"])`)).toMatch(
      /border-color: var\(--se-rail-past\);/u,
    );
  });

  it("shows the start's mark alone, its label hidden but not removed", () => {
    const label = rule(".se-start__label");
    expect(label).toMatch(/clip-path: inset\(50%\);/u);
    expect(label).not.toMatch(/display: none/u);
  });

  it("turns the mark in the spinner's place while a start is in flight", () => {
    expect(
      rule(
        '.se-controls\n    .se-start[aria-busy="true"]\n    > .se-glyph--spin',
      ),
    ).toMatch(/animation: se-spin 0\.8s linear infinite;/u);
    expect(rule(".se-controls .se-start .se-spinner")).toMatch(
      /display: none;/u,
    );
  });
});
