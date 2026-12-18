// T-95, the Wrapper's half (W-104, ADR-022): the bar is hidden from the game
// frame's mount until the game's `hello` is answered, or the wait runs out;
// a `hello` that names `vertical` puts the bar at the side, and any other
// name, or none, leaves it under the game; the view carries that as one
// attribute of the main element; and the stylesheet half: the bar hidden in
// its box while pending, the column from 62rem only, and a bar there that
// never floats and stands beside the stage, so the game's band is 0 and
// `H_min` is the taller of the bar and the stage (`layoutOf`). The browser row
// (`e2e/tests/t95-vertical-controller.spec.ts`) checks the layout.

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
    ui.app.gameCapable(["inset"], "vertical");
    expect(ui.controller()).toBe("vertical");
    expect(ui.frame()).toBe("inset");
  });

  it.each(["horizontal", "side-2", "verticals"])(
    "keeps the bar under the game for the name %s, which it does not know",
    name => {
      const ui = mounted();
      ui.app.gameAwaited();
      ui.app.gameCapable([], name);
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
    ui.app.gameCapable([], "vertical");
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
    ui.app.gameCapable([], "vertical");
    expect(ui.controller()).toBe("vertical");
  });

  it("leaves an answered bar alone when the wait's timer fires", () => {
    const ui = mounted();
    ui.app.gameAwaited();
    ui.app.gameCapable([], "vertical");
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
    // Every rule that names the vertical controller is inside that block.
    expect(stylesheet.split(SCOPE).length).toBe(block.split(SCOPE).length);
  });

  it("gives the column the narrowest bar's width, beside the stage", () => {
    expect(stylesheet).toContain("--se-side-w: 20rem;");
    expect(block).toContain(
      "grid-template-columns: var(--se-side-w) minmax(0, 1fr);",
    );
  });

  it("never lets the bar float, over an `inset` game's rule too, and says it stands beside the stage", () => {
    const rule = /:has\(> \.se-stage\) > \.se-bar \{([^}]*)\}/u.exec(block);
    expect(rule?.[1]).toContain("--se-floatable: 0;");
    expect(rule?.[1]).toContain("--se-beside: 1;");
    // As tall as its controls, at the column's head: never stretched.
    expect(rule?.[1]).toContain("align-self: start;");
  });

  it("reads top to bottom in the document's order, one slot to a row", () => {
    expect(block).toMatch(
      /grid-template-areas:\s*"menu balance"\s*"bet bet"\s*"status status"\s*"proof proof"\s*"start start";/u,
    );
  });

  it("keeps one height: a fixed readout, and the receipt's row kept", () => {
    expect(block).toMatch(/\.se-status-slot \{[^}]*height: 4\.5rem;/u);
    expect(block).toMatch(
      /\.se-bar:not\(\[data-cover\]\)\s+\.se-proof-slot:has\(> \[hidden\]\) \{\s*display: flex;/u,
    );
  });

  it("hangs the lines under the controls, not over the stage", () => {
    expect(block).toMatch(
      /\.se-lines \{[^}]*top: calc\(100% \+[^}]*bottom: auto;/u,
    );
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
