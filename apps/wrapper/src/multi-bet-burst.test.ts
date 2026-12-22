// T-96, a press of several rounds that cannot go on as shown (W-104):
// the starts still to come are dropped, never sent, when a typed error, a
// refusal, a start with no response, or a blocking state shows; a count the
// places free do not hold keeps the start control waiting, the count kept; in
// Auto the start control names no count and a press begins a run; and under
// 62rem, where the bar is under the game, neither the row nor the mode switch
// is in the page.

import { describe, expect, it } from "vitest";

import { START_THROTTLE_MS } from "./app-extras.ts";
import { bookRead } from "./fixtures/autoplay-reads.ts";
import { problemVector } from "./fixtures/vectors.ts";
import { type Wired, wired } from "./fixtures/wired.ts";

const OFFER = { unit: "balls", counts: [1, 2, 5, 10] };

/** A wired book session whose game said `hello` with these asks. */
const atBook = async (
  asks: Parameters<Wired["app"]["gameCapable"]>[1],
  capabilities: readonly ("overlap" | "inset")[] = ["overlap"],
): Promise<Wired> => {
  const ui = await wired(fake => {
    fake.reads.push(bookRead("book-lifecycle-idle", null));
    // A start is answered with the session's state, as an accepted one is.
    fake.answerStart(bookRead("book-lifecycle-idle", null));
    fake.overlap.setDepth(8);
  });
  // The game's `hello` fixes the depth, as the shell tells it (W-100).
  ui.fake.overlap.fixDepth(8);
  ui.app.gameCapable(capabilities, asks);
  return ui;
};

const counts = (ui: Wired): HTMLButtonElement[] => [
  ...ui.host.querySelectorAll<HTMLButtonElement>(".se-multi .se-count"),
];

const vertical = (): Promise<Wired> =>
  atBook({ controller: "vertical", multiBet: OFFER });

/** A press of five rounds: the first start went. */
const press = async (): Promise<Wired> => {
  const ui = await vertical();
  counts(ui)[2]?.click();
  ui.host.querySelector<HTMLButtonElement>(".se-start")?.click();
  expect(ui.fake.starts).toHaveLength(1);
  return ui;
};

describe("a press that cannot go on as shown", () => {
  it("drops the starts still to come when a typed error shows", async () => {
    const ui = await press();
    ui.timers.advance(START_THROTTLE_MS);
    expect(ui.fake.starts).toHaveLength(2);
    ui.app.accept(
      {
        kind: "problem",
        problem: problemVector("problem-default-code-invalid-argument"),
      },
      "poll",
    );
    ui.timers.advance(START_THROTTLE_MS * 10);
    expect(ui.fake.starts).toHaveLength(2);
  });

  it("drops them when the shell refuses a start", async () => {
    const ui = await press();
    ui.app.accept({ kind: "refused" }, "poll");
    ui.timers.advance(START_THROTTLE_MS * 10);
    expect(ui.fake.starts).toHaveLength(1);
  });

  it("drops them when a start gets no response", async () => {
    const ui = await wired(fake => {
      fake.reads.push(bookRead("book-lifecycle-idle", null));
      // No answer is scripted: the start reads as a network failure.
      fake.overlap.setDepth(8);
    });
    ui.fake.overlap.fixDepth(8);
    ui.app.gameCapable(["overlap"], {
      controller: "vertical",
      multiBet: OFFER,
    });
    counts(ui)[2]?.click();
    ui.host.querySelector<HTMLButtonElement>(".se-start")?.click();
    await Promise.resolve();
    await Promise.resolve();
    ui.timers.advance(START_THROTTLE_MS * 10);
    expect(ui.fake.starts).toHaveLength(1);
  });

  it("starts one round, and offers no more, while trouble already shows", async () => {
    const ui = await vertical();
    counts(ui)[2]?.click();
    // The shell refused the last request: trouble shows before the press.
    ui.app.accept({ kind: "refused" }, "poll");
    expect(counts(ui).map(count => count.disabled)).toEqual([
      false,
      true,
      true,
    ]);
    expect(ui.host.querySelector(".se-start__times")?.textContent).toBe("");
    ui.host.querySelector<HTMLButtonElement>(".se-start")?.click();
    ui.timers.advance(START_THROTTLE_MS * 10);
    expect(ui.fake.starts).toHaveLength(1);
  });

  it("drops them at a new typed error though an older one was showing at the press", async () => {
    const ui = await vertical();
    counts(ui)[2]?.click();
    const older = problemVector("problem-default-code-invalid-argument");
    ui.app.accept({ kind: "problem", problem: older }, "poll");
    // An older typed error is no trouble by itself: the press goes as shown.
    expect(ui.host.querySelector(".se-start__times")?.textContent).toBe(
      "5.00 EUR",
    );
    ui.host.querySelector<HTMLButtonElement>(".se-start")?.click();
    ui.timers.advance(START_THROTTLE_MS);
    expect(ui.fake.starts).toHaveLength(2);
    ui.app.accept({ kind: "problem", problem: { ...older } }, "poll");
    ui.timers.advance(START_THROTTLE_MS * 10);
    expect(ui.fake.starts).toHaveLength(2);
  });

  it("drops them when a run of autoplay goes", async () => {
    const ui = await press();
    ui.app.autoplayRun({ left: 3 });
    ui.timers.advance(START_THROTTLE_MS * 10);
    expect(ui.fake.starts).toHaveLength(1);
  });

  it("drops them when the app is disposed", async () => {
    const ui = await press();
    ui.app.dispose();
    ui.timers.advance(START_THROTTLE_MS * 10);
    expect(ui.fake.starts).toHaveLength(1);
  });

  it("drops them when a blocking state shows", async () => {
    const ui = await press();
    ui.app.block("session-ended");
    ui.timers.advance(START_THROTTLE_MS * 10);
    expect(ui.fake.starts).toHaveLength(1);
  });

  it("keeps the chosen count and waits for its places, never starting fewer", async () => {
    const ui = await vertical();
    counts(ui)[2]?.click();
    // Five of the eight places are taken: three are free.
    ui.fake.overlap.setInFlight(["a", "b", "c", "d", "e"]);
    ui.fake.overlap.fixDepth(8);
    const start = (): HTMLButtonElement | null =>
      ui.host.querySelector<HTMLButtonElement>(".se-start");
    expect(counts(ui).map(count => count.disabled)).toEqual([
      false,
      false,
      false,
    ]);
    expect(counts(ui).map(count => count.getAttribute("aria-pressed"))).toEqual(
      ["false", "false", "true"],
    );
    expect(ui.host.querySelector(".se-start__times")?.textContent).toBe(
      "5.00 EUR",
    );
    expect(start()?.disabled).toBe(true);
    start()?.click();
    ui.timers.advance(START_THROTTLE_MS * 10);
    expect(ui.fake.starts).toHaveLength(0);

    // Two rounds land: five places are free, and the press starts five.
    ui.fake.overlap.setInFlight(["a", "b", "c"]);
    ui.fake.overlap.fixDepth(8);
    expect(start()?.disabled).toBe(false);
    start()?.click();
    ui.timers.advance(START_THROTTLE_MS * 10);
    expect(ui.fake.starts).toHaveLength(5);
  });

  it("names no count in Auto, where a press begins a run", async () => {
    const ui = await wired(fake => {
      fake.reads.push(bookRead());
      fake.overlap.setDepth(8);
    });
    ui.fake.overlap.fixDepth(8);
    ui.app.gameCapable(["overlap"], {
      controller: "vertical",
      multiBet: OFFER,
    });
    counts(ui)[2]?.click();
    expect(ui.host.querySelector(".se-start__times")?.textContent).toBe(
      "5.00 EUR",
    );
    ui.host
      .querySelector<HTMLButtonElement>(".se-mode__option:last-child")
      ?.click();
    expect(ui.host.querySelector(".se-start__times")?.textContent).toBe("");
    ui.host.querySelector<HTMLButtonElement>(".se-start")?.click();
    ui.timers.advance(START_THROTTLE_MS * 10);
    expect(ui.fake.starts).toEqual([]);
    expect(ui.fake.autoplays).toHaveLength(1);
  });
});

describe("under 62rem, where the bar is under the game (W-104)", () => {
  it("has neither the row nor the mode switch while the column does not show, and both once it does", async () => {
    const original = globalThis.matchMedia;
    const listeners: (() => void)[] = [];
    const query = { matches: false };
    globalThis.matchMedia = ((media: string) => ({
      media,
      get matches() {
        return query.matches;
      },
      addEventListener: (_type: string, listener: () => void) => {
        listeners.push(listener);
      },
    })) as unknown as typeof globalThis.matchMedia;
    try {
      const ui = await wired(fake => {
        fake.reads.push(bookRead());
        fake.overlap.setDepth(8);
      });
      ui.fake.overlap.fixDepth(8);
      ui.app.gameCapable(["overlap"], {
        controller: "vertical",
        multiBet: OFFER,
      });
      // The bar is W-57's, whole: its autoplay segment, no row, no switch.
      expect(ui.host.querySelector(".se-multi")).toBeNull();
      expect(ui.host.querySelector(".se-mode")).toBeNull();
      expect(ui.host.querySelector(".se-autoplay")).not.toBeNull();
      // The page grows past 62rem: the column and its controls show.
      query.matches = true;
      for (const listener of listeners) listener();
      expect(ui.host.querySelector(".se-multi")).not.toBeNull();
      expect(ui.host.querySelector(".se-mode")).not.toBeNull();
      expect(ui.host.querySelector(".se-autoplay")).toBeNull();
    } finally {
      globalThis.matchMedia = original;
    }
  });
});
