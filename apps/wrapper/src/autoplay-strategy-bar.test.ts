// The autoplay strategy of config rounds in the bar's popover (W-61, RFC-010
// section D, ADR-027), and "Stop on any win" for every run: the player picks
// "Random" (the default) or "Always option n" up to the steps' smallest option
// count, and "After step k" or "Never" for the cash-out (after step 1 by
// default); the run begins with that strategy, and a book run takes none.

import { describe, expect, it } from "vitest";

import { strategyShapeOf } from "./autoplay-strategy.ts";
import { bookRead, v2Read } from "./fixtures/autoplay-reads.ts";
import { environmentDocument } from "./fixtures/environment.ts";
import { snapshotVector } from "./fixtures/vectors.ts";
import { type Wired, wired } from "./fixtures/wired.ts";
import { messagesFor } from "./messages.ts";

const m = messagesFor("en").messages;

// Steps autoplay is on in the configuration (`stepsAutoplay`).
const at = (read = v2Read("context-autoplay-on")): Promise<Wired> =>
  wired(
    fake => {
      fake.reads.push(read);
    },
    { document: environmentDocument({ stepsAutoplay: true }) },
  );

const open = (ui: Wired): void => {
  ui.host.querySelector<HTMLButtonElement>(".se-autoplay")?.click();
};

const select = (ui: Wired, id: string): HTMLSelectElement | null =>
  ui.host.querySelector<HTMLSelectElement>(`#${id}`);

/** Picks `value` in a select, as a player would. */
const choose = (field: HTMLSelectElement | null, value: string): void => {
  if (field === null) throw new Error("no select");
  field.value = value;
};

const choices = (field: HTMLSelectElement | null): string[] =>
  [...(field?.options ?? [])].map(option => option.textContent ?? "");

/** Sets the required loss limit, then the first count begins the run. */
const begin = (ui: Wired): void => {
  const loss = ui.host.querySelector<HTMLInputElement>("#se-autoplay-loss");
  if (loss !== null) loss.value = "5";
  ui.host.querySelector<HTMLButtonElement>(".se-count")?.click();
};

describe("the strategy's shape (RFC-010 D)", () => {
  it("is the steps' smallest option count and their number", () => {
    expect(strategyShapeOf(snapshotVector("cashorcrash-active-row2"))).toEqual({
      options: 3,
      steps: 3,
    });
  });

  it("is none for a book round", () => {
    expect(strategyShapeOf(snapshotVector("book-lifecycle-idle"))).toBe(
      undefined,
    );
  });
});

describe("the popover of a config game's run (W-61, RFC-010 D)", () => {
  it("offers Random first, then each option every step has, and Never for a one-step game", async () => {
    const ui = await at();
    open(ui);
    expect(choices(select(ui, "se-autoplay-pick"))).toEqual([
      m["autoplay.random"],
      "Always option 1",
      "Always option 2",
    ]);
    expect(choices(select(ui, "se-autoplay-cash-out"))).toEqual([
      m["autoplay.cashOutNever"],
    ]);
  });

  it("begins a random run by default, with the cash-out step", async () => {
    const ui = await at();
    open(ui);
    begin(ui);
    expect(ui.fake.autoplays.at(-1)?.strategy).toEqual({
      option: { kind: "random" },
      cashOutStep: 1,
    });
  });

  it("begins with the option the player fixed and Stop on any win", async () => {
    const ui = await at();
    open(ui);
    choose(select(ui, "se-autoplay-pick"), "1");
    ui.host.querySelector<HTMLInputElement>("#se-autoplay-win-stop")?.click();
    begin(ui);
    expect(ui.fake.autoplays.at(-1)).toMatchObject({
      stopOnWin: true,
      strategy: { option: { kind: "fixed", option: 1 }, cashOutStep: 1 },
    });
  });
});

describe("a book game's run", () => {
  it("offers no strategy, and sends none", async () => {
    const ui = await at(bookRead());
    open(ui);
    expect(select(ui, "se-autoplay-pick")).toBeNull();
    ui.host.querySelector<HTMLInputElement>("#se-autoplay-win-stop")?.click();
    ui.host.querySelector<HTMLButtonElement>(".se-count")?.click();
    expect(ui.fake.autoplays.at(-1)).toMatchObject({ stopOnWin: true });
    expect(ui.fake.autoplays.at(-1)).not.toHaveProperty("strategy");
  });
});
