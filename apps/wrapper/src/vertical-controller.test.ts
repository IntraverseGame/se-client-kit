// T-95, the Wrapper's half (W-104): the bar is hidden from the game
// frame's mount until the game's `hello` is answered, or the wait runs out;
// a `hello` that names `vertical` puts the bar at the side, and any other
// name, or none, leaves it under the game; the view carries that as one
// attribute of the main element; and the stylesheet half: the bar hidden in
// its box while pending, the column from 62rem only, and a bar there that
// never floats and stands beside the stage, so the game's band is 0 and
// `H_min` is the taller of the bar and the stage (`layoutOf`). A `hello` that
// names `vertical-overlay` with `inset` keeps the column's controls over a
// stage as wide as the page (ADR-025); without `inset` it is `vertical`. The
// browser row (`e2e/tests/t95-vertical-controller.spec.ts`) checks the layout.

import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { manualTimers } from "./fixtures/manual-timers.ts";
import { HELLO_WAIT_MS } from "./game-controller.ts";
import { layoutOf } from "./stage-layout.ts";
import { createWrapperApp } from "./wrapper-app.ts";

const mounted = (): {
  readonly app: ReturnType<typeof createWrapperApp>;
  readonly timers: ReturnType<typeof manualTimers>;
  readonly controller: () => string | undefined;
  readonly overlay: () => boolean;
  readonly frame: () => string | undefined;
} => {
  globalThis.document.body.replaceChildren();
  const host = globalThis.document.createElement("div");
  globalThis.document.body.append(host);
  const timers = manualTimers();
  const app = createWrapperApp({ doc: globalThis.document, host, timers });
  const main = host.querySelector<HTMLElement>(".se-main");
  const stage = host.querySelector<HTMLElement>(".se-stage");
  if (main === null || stage === null) throw new Error("no main element");
  return {
    app,
    timers,
    controller: () => main.dataset["controller"],
    overlay: () => main.hasAttribute("data-vertical-overlay"),
    frame: () => stage.dataset["frame"],
  };
};

describe("the bar's wait for the game's hello (W-104)", () => {
  it("shows the bar before any game frame is mounted", () => {
    expect(mounted().controller()).toBeUndefined();
  });

  it("hides the bar from the mount until the hello is answered", () => {
    const ui = mounted();
    ui.app.gameAwaited();
    expect(ui.controller()).toBe("pending");
    ui.app.gameCapable([]);
    expect(ui.controller()).toBeUndefined();
  });

  it("puts the bar at the side for a hello that names `vertical`", () => {
    const ui = mounted();
    ui.app.gameAwaited();
    ui.app.gameCapable(["inset"], { controller: "vertical" });
    expect(ui.controller()).toBe("vertical");
    expect(ui.overlay()).toBe(false);
    expect(ui.frame()).toBe("inset");
  });

  it("keeps the column's controls over the whole stage for `vertical-overlay` with `inset`", () => {
    const ui = mounted();
    ui.app.gameAwaited();
    ui.app.gameCapable(["inset"], { controller: "vertical-overlay" });
    // The vertical controller's rules, and the overlay's on top of them.
    expect(ui.controller()).toBe("vertical");
    expect(ui.overlay()).toBe(true);
    expect(ui.frame()).toBe("inset");
  });

  it("takes `vertical-overlay` without `inset` as `vertical`", () => {
    const ui = mounted();
    ui.app.gameAwaited();
    ui.app.gameCapable([], { controller: "vertical-overlay" });
    expect(ui.controller()).toBe("vertical");
    expect(ui.overlay()).toBe(false);
    expect(ui.frame()).toBe("apron");
  });

  it("drops the overlay under 62rem, where the name changes nothing", () => {
    const original = Object.getOwnPropertyDescriptor(window, "matchMedia");
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: (): unknown => ({ matches: false }),
    });
    try {
      const ui = mounted();
      ui.app.gameAwaited();
      ui.app.gameCapable(["inset"], { controller: "vertical-overlay" });
      expect(ui.overlay()).toBe(false);
    } finally {
      if (original === undefined) {
        Reflect.deleteProperty(window, "matchMedia");
      } else {
        Object.defineProperty(window, "matchMedia", original);
      }
    }
  });

  it.each(["horizontal", "side-2", "verticals"])(
    "keeps the bar under the game for the name %s, which it does not know",
    name => {
      const ui = mounted();
      ui.app.gameAwaited();
      ui.app.gameCapable([], { controller: name });
      expect(ui.controller()).toBeUndefined();
    },
  );

  it("shows the bar when the game is found incompatible", () => {
    const ui = mounted();
    ui.app.gameAwaited();
    ui.app.gameIncompatible();
    expect(ui.controller()).toBeUndefined();
  });

  it("keeps the bar at the side when the game turns incompatible later", () => {
    const ui = mounted();
    ui.app.gameAwaited();
    ui.app.gameCapable([], { controller: "vertical" });
    ui.app.gameIncompatible();
    expect(ui.controller()).toBe("vertical");
  });

  it("shows the bar when the wait runs out, and not before", () => {
    const ui = mounted();
    ui.app.gameAwaited();
    ui.timers.advance(HELLO_WAIT_MS - 1);
    expect(ui.controller()).toBe("pending");
    ui.timers.advance(1);
    expect(ui.controller()).toBeUndefined();
  });

  it("still takes a hello that comes after the wait", () => {
    const ui = mounted();
    ui.app.gameAwaited();
    ui.timers.advance(HELLO_WAIT_MS);
    ui.app.gameCapable([], { controller: "vertical" });
    expect(ui.controller()).toBe("vertical");
  });

  it("leaves an answered bar alone when the wait's timer fires", () => {
    const ui = mounted();
    ui.app.gameAwaited();
    ui.app.gameCapable([], { controller: "vertical" });
    ui.timers.advance(HELLO_WAIT_MS);
    expect(ui.controller()).toBe("vertical");
  });
});

describe("the stylesheet (W-104)", () => {
  const stylesheet = readFileSync(
    `${import.meta.dirname}/styles.css`,
    "utf8",
  ).replaceAll("\r\n", "\n");
  const SCOPE = '.se-main[data-controller="vertical"]';
  const start = stylesheet.indexOf("The vertical controller (W-104)");
  const open = stylesheet.indexOf("@media", start);
  const block = stylesheet.slice(open, stylesheet.indexOf("\n}\n", open));
  // The Turbo look shared with the default bar's pills, at
  // every width: under 62rem the pills are the bar whatever the game named.
  const turboStart = stylesheet.indexOf("/* The Turbo switch of the vertical");
  const turboEnd = stylesheet.indexOf("/* The split controller", turboStart);
  const turbo = stylesheet.slice(turboStart, turboEnd);
  // The overlay's float, wider still, between the block and the Turbo look.
  const floatStart = stylesheet.indexOf(
    "@media (width >= 68rem) and (aspect-ratio >= 4/3) {",
  );
  const float = stylesheet.slice(floatStart, turboStart);

  it("hides the pending bar in its box, and not the lines above it", () => {
    expect(stylesheet).toMatch(
      /\.se-main\[data-controller="pending"\] > \.se-bar \{\s*visibility: hidden;\s*\}/u,
    );
    expect(stylesheet).toMatch(
      /\.se-main\[data-controller="pending"\] \.se-lines \{\s*visibility: visible;\s*\}/u,
    );
    // Hidden, never removed: the bar keeps its height (W-49d).
    expect(stylesheet).not.toMatch(
      /data-controller="pending"\][^{]*\{[^}]*display:/u,
    );
  });

  it("lays the column out from 62rem only", () => {
    expect(block.startsWith("@media (width >= 62rem) {")).toBe(true);
    // Every rule naming the controller is in that block, the overlay's float,
    // or the Turbo look.
    expect(turboStart).toBeGreaterThan(-1);
    expect(floatStart).toBeGreaterThan(stylesheet.indexOf(block));
    expect(stylesheet.split(SCOPE).length).toBe(
      block.split(SCOPE).length +
        float.split(SCOPE).length +
        turbo.split(SCOPE).length -
        2,
    );
  });

  it("gives the card the design's width, beside the stage", () => {
    expect(stylesheet).toContain("--se-side-w: 21.25rem;");
    // The card, set in from the page's edges by its margin on each side.
    expect(block).toMatch(
      /grid-template-columns:\s*calc\(var\(--se-side-w\) \+ 2 \* var\(--ds-space-3\)\)\s*minmax\(0, 1fr\);/u,
    );
    expect(block).toMatch(
      /\[data-controller="vertical"\]::before \{[^}]*border-radius: var\(--ds-radius-xl\);/u,
    );
  });

  it("never lets the bar float, over an `inset` game's rule too, and says it stands beside the stage", () => {
    const rule = /:has\(> \.se-stage\) > \.se-bar \{([^}]*)\}/u.exec(block);
    expect(rule?.[1]).toContain("--se-floatable: 0;");
    expect(rule?.[1]).toContain("--se-beside: 1;");
    // As tall as its controls, at the column's head: never stretched.
    expect(rule?.[1]).toContain("align-self: start;");
  });

  it("reads top to bottom, one control to a row, as the design has them", () => {
    expect(block).toMatch(
      /grid-template-areas:\s*"menu proof"\s*"rule rule"\s*"mode mode"\s*"bet bet"\s*"run run"\s*"turbo turbo"\s*"start start"\s*"status status";/u,
    );
    // The start slot's parts are rows of the column themselves.
    expect(block).toMatch(
      /:is\(\.se-start-slot, \.se-controls\) \{\s*display: contents;/u,
    );
  });

  it("keeps one height: a status slot of a set height, and the foot's room kept", () => {
    expect(block).toMatch(/\.se-status-slot \{[^}]*height: 3\.5rem;/u);
    expect(block).toMatch(/--se-foot: 6rem;/u);
    expect(block).toMatch(
      /padding: var\(--ds-space-4\) var\(--ds-space-4\) var\(--se-foot\);/u,
    );
  });

  it("stands the balance at the column's foot, solid, over the room kept for it", () => {
    const rule = String(/\.se-balance \{([^}]*)\}/u.exec(block)?.[1]);
    expect(rule).toContain("position: fixed;");
    expect(rule).toContain(
      "inset-block-end: calc(var(--ds-space-3) + var(--ds-space-4));",
    );
    expect(rule).toContain("background: var(--se-bar);");
  });

  it("hangs the lines under the controls, not over the stage", () => {
    expect(block).toMatch(
      /\.se-lines \{[^}]*top: calc\(100% - var\(--se-foot\)[^}]*bottom: auto;/u,
    );
  });

  it("draws its controls slimmer, each still pressed over 2.75rem of height", () => {
    expect(block).toMatch(
      /\.se-turbo\s*\)::after \{[^}]*inset: calc\(\(100% - var\(--ds-control-h\)\) \/ 2\) 0;/u,
    );
  });

  it("draws the bet as one pill with Max inline, and offers no Min", () => {
    expect(block).toMatch(
      /\.se-bet \{[^}]*height: 3\.125rem;[^}]*border-radius: var\(--ds-radius-pill\);/u,
    );
    expect(block).toMatch(/\.se-quick:first-child \{\s*display: none;/u);
    // Max is a pill chip, as in the pills, with no rule before it.
    expect(block).toMatch(
      /\.se-quick \{[^}]*height: var\(--ds-control-h-sm\);[^}]*border-radius: var\(--ds-radius-pill\);/u,
    );
    expect(block).not.toMatch(/\.se-quick-group(::before| \{[^}]*border)/u);
  });

  it("centres the status and shows a result's amount without its win or loss mark", () => {
    expect(block).toMatch(/\.se-status \{[^}]*justify-content: center;/u);
    // Only the result heading's marks: any other mark keeps its place (W-47).
    const rules = block.matchAll(/([^{};/]+)\{\s*display: none;\s*\}/gu);
    const hidden = [...rules]
      .map(rule => String(rule[1]).replaceAll(/\s+/gu, " ").trim())
      .filter(selector => selector.includes(".se-icon--"));
    expect(hidden.length).toBeGreaterThan(0);
    for (const selector of hidden) {
      expect(selector).toContain(".se-result-heading");
    }
    expect(hidden.join(" ")).toContain(".se-icon--win");
    expect(hidden.join(" ")).toContain(".se-icon--loss");
    expect(hidden.join(" ")).not.toMatch(/\.se-icon--(?!(?:win|loss)\b)/u);
  });

  it("draws Turbo as the switch alone, and says the chosen speed in words only once pressed", () => {
    expect(turbo).toMatch(
      /\.se-turbo \{[^}]*border: 0;[^}]*background: transparent;/u,
    );
    // The word needs a press (`data-toggled`), sits on the thumb inside the
    // hidden track, never on the button itself (its name stays "Turbo"), and
    // each speed has its own keyframes, so a press starts them again.
    expect(turbo).toMatch(
      /\.se-turbo\[data-toggled\]\s+\.se-switch-thumb::after \{[^}]*content: attr\(data-word\);[^}]*opacity: 0;[^}]*animation: se-speed-normal/u,
    );
    expect(turbo).toMatch(
      /\[data-toggled\]\[aria-checked="true"\]\s+\.se-switch-thumb::after \{\s*animation-name: se-speed-fast;/u,
    );
    expect(turbo).not.toMatch(
      /\.se-turbo(\[[^\]]*\])*::(before|after) \{[^}]*content: attr/u,
    );
    // With reduced motion there is no word and no slide: every animation
    // and the thumb's transition are under `no-preference` only.
    const moving = turbo.slice(
      turbo.indexOf("@media (prefers-reduced-motion: no-preference)"),
    );
    expect(moving).toMatch(/transition: inset-inline-start/u);
    expect(turbo.match(/animation(-name)?: se-(speed|mark)-/gu)).toEqual(
      moving.match(/animation(-name)?: se-(speed|mark)-/gu),
    );
    expect(turbo.slice(0, turbo.length - moving.length)).not.toMatch(
      /transition: inset-inline-start/u,
    );
  });

  it("gives Turbo a row of its own, with a switch of two speeds whose thumb is the chosen half", () => {
    expect(block).toMatch(/"turbo turbo"\s*"start start"/u);
    expect(turbo).toMatch(
      /\.se-switch-track::before \{[^}]*content: "\\203A";/u,
    );
    expect(turbo).toMatch(/\.se-switch-track::after \{[^}]*content: "\\BB";/u);
    expect(turbo).toMatch(
      /\.se-turbo\[aria-checked="true"\]\s+\.se-switch-thumb \{\s*inset-inline-start: 50%;/u,
    );
  });

  it("names no colour of its own: the kit's tokens only", () => {
    expect(block).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(/iu);
  });

  const BESIDE = {
    wide: true,
    beside: true,
    frame: "inset",
    mainHeight: 720,
    gap: 14,
    stageMinimum: 270,
  } as const;

  it("so the game's band is 0 and the minimum is the taller of the bar and the stage", () => {
    expect(layoutOf({ ...BESIDE, barHeight: 461.2 })).toEqual({
      floating: false,
      insetBottom: 0,
      minimum: 462,
    });
    // A state on the cover leaves a short bar: the stage's minimum holds.
    expect(layoutOf({ ...BESIDE, barHeight: 78 }).minimum).toBe(270);
  });

  it("leaves the bar under the game as it was", () => {
    expect(
      layoutOf({ ...BESIDE, beside: false, wide: false, barHeight: 150 })
        .minimum,
    ).toBe(150 + 270);
  });
});
