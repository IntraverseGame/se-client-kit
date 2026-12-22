// T-96, the places free of a press of several rounds (W-100, W-104):
// the Wrapper takes them from the shell's own count, which also holds the
// ended rounds queued behind an earlier one and the results not yet shown, not
// only the rounds in flight. A press never starts more rounds than the shell
// will accept: a count it has no places for keeps the start control waiting.

import { describe, expect, it } from "vitest";

import { START_THROTTLE_MS } from "./app-extras.ts";
import { bookRead } from "./fixtures/autoplay-reads.ts";
import { wired } from "./fixtures/wired.ts";

const OFFER = { unit: "balls", counts: [1, 2, 5, 10] };

describe("the places free, with ended rounds waiting", () => {
  it("offers and starts no more rounds than the shell has places for", async () => {
    const ui = await wired(fake => {
      fake.reads.push(bookRead("book-lifecycle-idle", null));
      fake.answerStart(bookRead("book-lifecycle-idle", null));
      fake.overlap.setDepth(8);
    });
    ui.fake.overlap.fixDepth(8);
    ui.app.gameCapable(["overlap"], {
      controller: "vertical",
      multiBet: OFFER,
    });
    const counts = (): HTMLButtonElement[] => [
      ...ui.host.querySelectorAll<HTMLButtonElement>(".se-multi .se-count"),
    ];
    counts()[2]?.click();
    // One slow round in flight and five ended ones queued behind it: the shell
    // has two places left, though only one round is in flight.
    ui.fake.overlap.setInFlight(["slow"]);
    ui.fake.overlap.setQueued(5);
    expect(ui.fake.session.places()).toBe(2);
    ui.fake.overlap.fixDepth(8);
    expect(counts().map(count => count.disabled)).toEqual([
      false,
      false,
      false,
    ]);
    expect(ui.host.querySelector(".se-start__times")?.textContent).toBe(
      "5.00 EUR",
    );
    const start = (): HTMLButtonElement | null =>
      ui.host.querySelector<HTMLButtonElement>(".se-start");
    expect(start()?.disabled).toBe(true);
    // The player picks a count the places hold: the press starts it.
    counts()[1]?.click();
    expect(start()?.disabled).toBe(false);
    start()?.click();
    ui.timers.advance(START_THROTTLE_MS * 10);
    expect(ui.fake.starts).toHaveLength(2);
  });

  it("keeps the count of the rounds in flight when no ended round waits", async () => {
    const ui = await wired(fake => {
      fake.reads.push(bookRead("book-lifecycle-idle", null));
      fake.overlap.setDepth(8);
    });
    ui.fake.overlap.setInFlight(["a", "b", "c"]);
    expect(ui.fake.session.places()).toBe(5);
  });
});
