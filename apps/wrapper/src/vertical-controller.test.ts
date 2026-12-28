// T-95, the Wrapper's half (W-104): the bar is hidden from the game
// frame's mount until the game's `hello` is answered, or the wait runs out;
// a `hello` that names `vertical` puts the bar at the side, and any other
// name, or none, leaves it under the game; the view carries that as one
// attribute of the main element. A `hello` that names `vertical-overlay` with
// `inset` keeps the column's controls over a stage as wide as the page
// (ADR-025); without `inset` it is `vertical`. The stylesheet half is
// vertical-controller-styles.test.ts's; the browser row
// (`e2e/tests/t95-vertical-controller.spec.ts`) checks the layout.

import { afterEach, describe, expect, it, vi } from "vitest";

import { manualTimers } from "./fixtures/manual-timers.ts";
import { readOf } from "./fixtures/screen.ts";
import { HELLO_WAIT_MS } from "./game-controller.ts";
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
  // A session with no round: off the loading cover, which has no controller.
  app.accept(readOf("coinflip-idle"), "poll");
  const main = host.querySelector<HTMLElement>(".se-main");
  const stage = host.querySelector<HTMLElement>(".se-stage");
  if (main === null || stage === null) throw new Error("no main element");
  return {
    app,
    timers,
    controller: () => main.dataset["controller"],
    overlay: () => main.dataset["verticalOverlay"] !== undefined,
    frame: () => stage.dataset["frame"],
  };
};

afterEach(() => {
  vi.unstubAllGlobals();
});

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
    vi.stubGlobal("matchMedia", (): unknown => ({ matches: false }));
    const ui = mounted();
    ui.app.gameAwaited();
    ui.app.gameCapable(["inset"], { controller: "vertical-overlay" });
    expect(ui.overlay()).toBe(false);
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

  it.each(["vertical", "vertical-overlay", "split"])(
    "keeps %s on a cover over the game, and gives way to the default bar in a final state",
    controller => {
      const ui = mounted();
      ui.app.gameCapable(["inset"], { controller });
      const named = ui.controller();
      const overlay = ui.overlay();
      expect(named).toBeDefined();
      ui.app.block("out-of-sync");
      expect(ui.controller()).toBe(named);
      expect(ui.overlay()).toBe(overlay);
      ui.app.block("session-ended");
      expect(ui.controller()).toBeUndefined();
      expect(ui.overlay()).toBe(false);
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
