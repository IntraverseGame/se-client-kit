// Each fix against its rule: the wait for the game's `hello` ends with the app
// (W-104); the locked Manual / Auto switch shows Manual while the free-bet
// switch is on (W-74); a limit field keeps its focus when the controls are
// drawn again (W-46); and a press of several rounds times each start from the
// one before it, so no two leave closer than the throttle (W-104).

import { describe, expect, it } from "vitest";

import { START_THROTTLE_MS } from "./app-extras.ts";
import { lockedMode } from "./auto-mode.ts";
import { elementBuilder } from "./dom.ts";
import { mount } from "./fixtures/app.ts";
import { bookRead } from "./fixtures/autoplay-reads.ts";
import { wired } from "./fixtures/wired.ts";
import { HELLO_WAIT_MS } from "./game-controller.ts";
import { messagesFor } from "./messages.ts";
import type { AutoplayView } from "./view-options.ts";

const m = messagesFor("en").messages;

/** An autoplay view whose kept draft is on Auto. */
const leftOnAuto: AutoplayView = {
  counts: [10],
  requireLossLimit: false,
  draft: () => ({ auto: true, loss: "", win: "" }),
  keepDraft: () => {},
};

/** The two options' pressed states, Manual then Auto. */
const pressed = (element: HTMLElement): (string | null)[] =>
  [...element.querySelectorAll("button")].map(button =>
    button.getAttribute("aria-pressed"),
  );

describe("the wait for the game's hello (W-104)", () => {
  it("ends with the app: no timer is left once it is disposed", () => {
    const ui = mount();
    ui.app.gameAwaited();
    expect(ui.timers.pendingDelays()).toContain(HELLO_WAIT_MS);
    ui.app.dispose();
    expect(ui.timers.pendingDelays()).not.toContain(HELLO_WAIT_MS);
  });

  it("leaves no timer pending once the hello is answered", () => {
    const ui = mount();
    ui.app.gameAwaited();
    expect(ui.timers.pendingDelays()).toContain(HELLO_WAIT_MS);
    ui.app.gameCapable([]);
    expect(ui.timers.pendingDelays()).not.toContain(HELLO_WAIT_MS);
  });

  it("keeps one wait when the frame is pointed again", () => {
    const ui = mount();
    ui.app.gameAwaited();
    ui.timers.advance(1000);
    ui.app.gameAwaited();
    expect(
      ui.timers.pendingDelays().filter(delay => delay >= HELLO_WAIT_MS - 1000),
    ).toEqual([HELLO_WAIT_MS]);
  });
});

describe("the locked Manual / Auto switch (W-74, W-104)", () => {
  it("shows Manual while the free-bet switch is on, Auto kept for later", () => {
    const el = elementBuilder(document);
    expect(pressed(lockedMode(el, document, m, leftOnAuto, true))).toEqual([
      "true",
      "false",
    ]);
    expect(pressed(lockedMode(el, document, m, leftOnAuto, false))).toEqual([
      "false",
      "true",
    ]);
  });
});

describe("the autoplay limit fields (W-46)", () => {
  it("carry a focus key, so the controls drawn again keep the focus there", async () => {
    const ui = await wired(fake => {
      fake.reads.push(bookRead());
    });
    ui.app.gameCapable([], { controller: "vertical" });
    ui.host.querySelectorAll<HTMLButtonElement>(".se-mode__option")[1]?.click();
    const keys = [
      ...ui.host.querySelectorAll<HTMLInputElement>(".se-limit input"),
    ].map(input => [input.id, input.dataset["focusKey"]]);
    expect(keys.length).toBeGreaterThan(0);
    for (const [id, key] of keys) expect(key).toBe(id);
  });
});

describe("a press of several rounds", () => {
  it("schedules one start at a time, each a throttle after the last that left", async () => {
    const ui = await wired(fake => {
      fake.reads.push(bookRead("book-lifecycle-idle", null));
      fake.answerStart(bookRead("book-lifecycle-idle", null));
      fake.overlap.setDepth(8);
    });
    ui.fake.overlap.fixDepth(8);
    ui.app.gameCapable(["overlap"], {
      controller: "vertical",
      multiBet: { unit: "balls", counts: [1, 2, 5] },
    });
    ui.host
      .querySelectorAll<HTMLButtonElement>(".se-multi .se-count")[2]
      ?.click();
    ui.host.querySelector<HTMLButtonElement>(".se-start")?.click();
    expect(ui.fake.starts).toHaveLength(1);
    // Only the next start waits; the later ones are timed from it.
    const throttles = (): number[] =>
      ui.timers.pendingDelays().filter(delay => delay <= START_THROTTLE_MS * 4);
    expect(throttles()).toEqual([START_THROTTLE_MS]);
    ui.timers.advance(START_THROTTLE_MS);
    expect(ui.fake.starts).toHaveLength(2);
    expect(throttles()).toEqual([START_THROTTLE_MS]);
    ui.timers.advance(START_THROTTLE_MS * 10);
    expect(ui.fake.starts).toHaveLength(5);
  });
});
