// T-97's browser row (W-104, W-100): several rounds from one press.
// The reference game, which declares `overlap`, is made to name the vertical
// controller and offer counts of balls in its `hello`
// (harness/game-with-controller.ts), against the fake Play API's player-seed
// engine on the `book-on-config` round (a bet of 25.00 USD, a balance of
// 250.00 USD). At 1280 by 720 the column shows a row of the counts under the
// bet, labelled with the Wrapper's word for the unit, "Balls". A press at
// count 5 sends five starts of the bet, each with its own seed, none less than
// 80 ms after the one before on the page's clock, and a sixth never; the start
// control names what the press stakes, "125.00 USD". A count the balance does
// not cover is disabled. The engine holds one vendored round, so it answers the
// first start and the others hang: what is shown after them is the unit
// tests'. A count above the free places is not reached here (it needs rounds
// in flight, which the engine's one receipt cannot give): `multi-bet-burst.test.ts`.
// Every browser project.

import type { Locator, Page } from "@playwright/test";

import { gameWithController } from "./harness/game-with-controller.ts";
import { expect, test } from "./harness/player-seed-play.ts";
import { advanceUntil } from "./harness/round-play.ts";
import { recordStartTimes, startTimes } from "./harness/start-times.ts";
import {
  launch,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

/** The least gap between two starts of one press, in milliseconds. */
const THROTTLE_MS = 80;

/** The game's offer: the unit's name, and the counts (1 is always on offer). */
const OFFER = { unit: "balls", counts: [1, 5, 8] } as const;

/** The count button named as the bar names it. */
const count = (page: Page, n: number): Locator =>
  page.getByRole("button", { name: `${String(n)} Balls`, exact: true });

/** The start calls the fake served. */
const starts = (fake: Parameters<typeof servedFor>[0]): readonly unknown[] =>
  servedFor(fake, "startRound").map(call => call.body);

test.describe("T-97: several rounds from one press", () => {
  test.use({ seedCaseName: "book-on-config" });

  test.beforeEach(async ({ page, context, fakePlayApi, engine }) => {
    await gameWithController(context, "vertical", {
      overlap: true,
      multiBet: OFFER,
    });
    await recordStartTimes(context);
    // The engine takes the first start, whose seed it holds; the four others
    // of a press of five are never answered (see the header).
    fakePlayApi.answer(
      "startRound",
      engine.startRound,
      { kind: "hang" },
      { kind: "hang" },
      { kind: "hang" },
      { kind: "hang" },
    );
    await page.setViewportSize({ width: 1280, height: 720 });
    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
  });

  test("shows the Wrapper's word and the counts, names the count and the total", async ({
    page,
  }) => {
    const row = page.getByRole("group", { name: "Balls" });
    await expect(row.getByRole("button")).toHaveText(["1", "5", "8"]);
    await expect(count(page, 1)).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".se-multi__times")).toHaveText("1 × 25.00 USD");
    // One round stakes the bet itself: no total beside the label.
    await expect(page.locator(".se-start__times")).toHaveText("");

    await count(page, 5).click();
    await expect(count(page, 5)).toHaveAttribute("aria-pressed", "true");
    await expect(count(page, 1)).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator(".se-multi__times")).toHaveText("5 × 25.00 USD");
    await expect(page.locator(".se-start__times")).toHaveText("125.00 USD");
  });

  test("a press at 1 starts one round", async ({ page, fakePlayApi }) => {
    await page.locator(".se-start").click();
    await advanceUntil(page, () =>
      Promise.resolve(servedFor(fakePlayApi, "startRound").length > 0),
    );
    await page.clock.runFor(2000);
    expect(starts(fakePlayApi)).toHaveLength(1);
  });

  test("a press at 5 starts five rounds, each with its own seed, 80 ms or more apart", async ({
    page,
    fakePlayApi,
  }) => {
    await count(page, 5).click();
    await page.locator(".se-start").click();
    await advanceUntil(page, () =>
      Promise.resolve(servedFor(fakePlayApi, "startRound").length >= 5),
    );
    // Time passes: no sixth start follows.
    await page.clock.runFor(2000);
    const bodies = starts(fakePlayApi) as readonly Record<string, unknown>[];
    expect(bodies).toHaveLength(5);
    // Each start is its own: a seed commitment of its own, the same bet.
    expect(new Set(bodies.map(body => body["playerSeedHash"])).size).toBe(5);
    expect(new Set(bodies.map(body => JSON.stringify(body["bet"]))).size).toBe(
      1,
    );
    const times = await startTimes(page);
    expect(times).toHaveLength(5);
    for (const [at, time] of times.entries()) {
      if (at > 0) {
        expect(time - (times[at - 1] ?? 0)).toBeGreaterThanOrEqual(THROTTLE_MS);
      }
    }
  });

  test("a count the balance does not cover is disabled, and the total follows the bet", async ({
    page,
  }) => {
    // 8 of 25.00 is 200.00 of 250.00.
    await expect(count(page, 8)).toBeEnabled();
    await page.getByRole("button", { name: TEXT.raiseBet }).click();
    await expect(page.locator(".se-multi__times")).toHaveText("1 × 50.00 USD");
    // 8 of 50.00 is 400.00: more than the balance. 5 of 50.00 is all of it.
    await expect(count(page, 8)).toBeDisabled();
    await expect(count(page, 5)).toBeEnabled();
    await count(page, 5).click();
    await expect(page.locator(".se-start__times")).toHaveText("250.00 USD");
  });
});
