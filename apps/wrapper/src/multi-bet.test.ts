// T-96, the number of rounds (W-104): the row shows only in the vertical
// controller, for a game whose `hello` offered `multiBet` and declared
// `overlap`, with only the counts the session's depth holds; its label is the
// Wrapper's own word for the unit, and "Rounds" for a name it does not know;
// one press starts the chosen count of rounds of the bet, each its own start,
// the bets' throttle apart, and never more than the places free; the starts
// still to come are dropped when a typed error, a refusal, or a blocking state
// shows; the balance covers a count by a `bigint` comparison in base units; the
// count and the bet show as the Snapshot formatted them, and no total is
// computed; in Auto the start control names no count.

import { describe, expect, it, vi } from "vitest";

import { START_THROTTLE_MS } from "./app-extras.ts";
import { bookRead } from "./fixtures/autoplay-reads.ts";
import { type Wired, wired } from "./fixtures/wired.ts";
import { messagesFor } from "./messages.ts";
import { covers, offerWithin, unitLabel } from "./multi-bet.ts";
import type { ShownAmount } from "./round-input.ts";

const m = messagesFor("en").messages;
const OFFER = { unit: "balls", counts: [1, 2, 5, 10] };

const amount = (value: string, unit = "EUR"): ShownAmount => ({
  value,
  unit,
  decimals: 2,
  formatted: `€${value}`,
});

describe("the offer and the balance", () => {
  it("keeps only the counts the session's depth holds", () => {
    expect(offerWithin(OFFER, 8)).toEqual({ unit: "balls", counts: [1, 2, 5] });
    expect(offerWithin(OFFER, 100)).toEqual(OFFER);
  });

  it("offers nothing with fewer than two counts left, or with no offer", () => {
    expect(offerWithin(OFFER, 1)).toBeUndefined();
    expect(offerWithin({ unit: "balls", counts: [10, 20] }, 8)).toBeUndefined();
    expect(offerWithin(undefined, 8)).toBeUndefined();
  });

  it("always offers one round, the least a press starts", () => {
    expect(offerWithin({ unit: "balls", counts: [2, 5] }, 8)).toEqual({
      unit: "balls",
      counts: [1, 2, 5],
    });
  });

  it("has its own word for a unit it knows, and Rounds for any other", () => {
    expect(unitLabel(m, "balls")).toBe("Balls");
    expect(unitLabel(m, "spins")).toBe("Spins");
    expect(unitLabel(m, "free-bonus")).toBe("Rounds");
    expect(unitLabel(m, "rounds")).toBe("Rounds");
  });

  it("compares the balance with the count's bets in base units, as bigint", () => {
    expect(covers(amount("500"), amount("100"), 5)).toBe(true);
    expect(covers(amount("499"), amount("100"), 5)).toBe(false);
    // Beyond a JS number's exact range.
    expect(
      covers(amount("90071992547409930"), amount("9007199254740993"), 10),
    ).toBe(true);
    expect(
      covers(amount("90071992547409929"), amount("9007199254740993"), 10),
    ).toBe(false);
  });

  it("covers nothing across units, or for a value that is not base units", () => {
    expect(covers(amount("500", "USD"), amount("100"), 1)).toBe(false);
    expect(covers(amount("5.00"), amount("100"), 1)).toBe(false);
  });
});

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

describe("the row in the bar (W-104)", () => {
  it("is not shown in the bar under the game", async () => {
    const ui = await atBook({ multiBet: OFFER });
    expect(ui.host.querySelector(".se-multi")).toBeNull();
  });

  it("is not shown for a game that did not declare overlap", async () => {
    const ui = await atBook({ controller: "vertical", multiBet: OFFER }, [
      "inset",
    ]);
    expect(ui.host.querySelector(".se-multi")).toBeNull();
  });

  it("is not shown without the game's offer", async () => {
    const ui = await atBook({ controller: "vertical" });
    expect(ui.host.querySelector(".se-multi")).toBeNull();
  });
});

const vertical = (): Promise<Wired> =>
  atBook({ controller: "vertical", multiBet: OFFER });

describe("one press, several rounds (W-104)", () => {
  it("shows the unit's label and the counts the depth holds, the first pressed", async () => {
    const ui = await vertical();
    expect(ui.host.querySelector(".se-multi .se-label")?.textContent).toBe(
      "Balls",
    );
    expect(counts(ui).map(count => count.textContent)).toEqual(["1", "2", "5"]);
    expect(counts(ui).map(count => count.getAttribute("aria-pressed"))).toEqual(
      ["true", "false", "false"],
    );
    expect(ui.host.querySelector(".se-start__times")?.textContent).toBe("");
  });

  it("starts one round at the count of 1", async () => {
    const ui = await vertical();
    ui.host.querySelector<HTMLButtonElement>(".se-start")?.click();
    ui.timers.advance(START_THROTTLE_MS * 10);
    expect(ui.fake.starts).toHaveLength(1);
  });

  it("names the total on the start control and the count beside the label, with the bet as shown", async () => {
    const ui = await vertical();
    counts(ui)[2]?.click();
    expect(ui.host.querySelector(".se-start__times")?.textContent).toBe(
      "5.00 EUR",
    );
    const bet = String(
      ui.host.querySelector(".se-stepper__value")?.textContent,
    );
    expect(bet).toMatch(/\d/u);
    expect(ui.host.querySelector(".se-multi__times")?.textContent).toBe(
      `5 × ${bet}`,
    );
  });

  it("starts the chosen count of rounds, each its own start, the throttle apart", async () => {
    const ui = await vertical();
    counts(ui)[2]?.click();
    ui.host.querySelector<HTMLButtonElement>(".se-start")?.click();
    expect(ui.fake.starts).toHaveLength(1);
    ui.timers.advance(START_THROTTLE_MS - 1);
    expect(ui.fake.starts).toHaveLength(1);
    ui.timers.advance(1);
    expect(ui.fake.starts).toHaveLength(2);
    ui.timers.advance(START_THROTTLE_MS * 3);
    expect(ui.fake.starts).toHaveLength(5);
    ui.timers.advance(START_THROTTLE_MS * 10);
    expect(ui.fake.starts).toHaveLength(5);
    // The same bet each time.
    expect(new Set(ui.fake.starts.map(bet => bet.value)).size).toBe(1);
  });

  it("labels one press's starts alike, each press its own, a single round none", async () => {
    const ui = await vertical();
    const start = vi.spyOn(ui.fake.session, "start");
    const press = (): void => {
      ui.host.querySelector<HTMLButtonElement>(".se-start")?.click();
      ui.timers.advance(START_THROTTLE_MS * 10);
    };
    counts(ui)[1]?.click();
    press();
    press();
    counts(ui)[0]?.click();
    press();
    const batches = start.mock.calls.map(([, , batch]) => batch);
    expect(batches).toHaveLength(5);
    expect(batches[0]).toBeDefined();
    expect(batches[1]).toBe(batches[0]);
    expect(batches[2]).toBeDefined();
    expect(batches[3]).toBe(batches[2]);
    expect(batches[2]).not.toBe(batches[0]);
    expect(batches[4]).toBeUndefined();
  });
});
