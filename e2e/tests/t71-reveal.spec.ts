// T-71's browser row (W-38's `reveal` capability, W-101): the reference game
// declares `reveal`, so when the player's move wins, the Wrapper's bar reads
// "Revealing", with no result and no payout, while the game reveals the
// result; once the game says `revealed` (after its 150 ms of motion, on the
// page's clock), the bar shows the result and its payout. On a book round
// whose start's answer carries the result (W-86), the bar shows none of it
// before the game is sent the result: it waits for the read. Every browser
// project.

import { gameWithController } from "./harness/game-with-controller.ts";
import { gameWithout } from "./harness/game-without-reveal.ts";
import { expect, test } from "./harness/player-seed-play.ts";
import { amountOf } from "./harness/player-seed-snapshot.ts";
import { toPlay } from "./harness/player-seed-ui.ts";
import { advanceUntil, callTails, shows } from "./harness/round-play.ts";
import { shownAmount } from "./harness/shown-amount.ts";
import {
  launch,
  resultPayout,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

test.describe("T-71: the bar waits for the game's reveal", () => {
  test("reads Revealing until the game says revealed, then shows the result", async ({
    page,
    fakePlayApi,
    round,
  }) => {
    await toPlay(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.active);
    // The page's clock stops, so the game's motion waits for the test.
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(now + 100);
    await callTails(page);
    await expect(statusHeading(page)).toHaveText(TEXT.revealing);
    const payout = amountOf(
      (BigInt(round.stake) * 2n).toString(),
      round.currency,
    );
    await expect(resultPayout(page)).toHaveCount(0);
    await page.clock.runFor(500);
    await expect(statusHeading(page)).toHaveText(TEXT.won);
    await expect(resultPayout(page)).toHaveText(
      `${TEXT.win} +${shownAmount(payout)}`,
    );
  });

  test("the vertical controller shows only the reveal indicator and then the loss amount", async ({
    page,
    context,
    fakePlayApi,
    engine,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await gameWithController(context, "vertical");
    engine.loseTheRound();
    await toPlay(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.active);
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(now + 100);
    await callTails(page);
    await expect(statusHeading(page)).toHaveText(TEXT.revealing);
    await expect(
      statusHeading(page).locator(".se-icon--progress"),
    ).toBeVisible();
    await expect(page.getByText("The game is showing the result.")).toHaveCount(
      0,
    );
    await page.clock.runFor(500);
    await expect(statusHeading(page)).toHaveText(TEXT.lost);
    await expect(statusHeading(page).locator(".se-icon--loss")).toBeHidden();
    await expect(resultPayout(page)).toBeVisible();
  });
});

test.describe("T-71: a book round of a game that reveals", () => {
  test.use({ seedCaseName: "book-on-config" });

  test("shows no result from the start's answer to a one-round game, and reveals the read's", async ({
    page,
    context,
    fakePlayApi,
  }) => {
    await gameWithout(context, ["overlap"]);
    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    // The shell's read after the start (W-86) gets no answer for now.
    const readsBefore = servedFor(fakePlayApi, "getSnapshot").length;
    fakePlayApi.answer("getSnapshot", { kind: "hang" });
    await page.getByRole("button", { name: TEXT.placeBet }).click();
    await expect
      .poll(() => servedFor(fakePlayApi, "getSnapshot").length)
      .toBe(readsBefore + 1);
    // The start's answer came with the result, and the bar does not show it.
    await expect(statusHeading(page)).toHaveText(TEXT.starting);
    await expect(resultPayout(page)).toHaveCount(0);
    // The held read times out; the shell reads again, the game is sent the
    // result and reveals it, and the bar shows it.
    await advanceUntil(page, shows(statusHeading(page), TEXT.won));
  });

  test("holds the start's answer of an overlap game until the game says revealed", async ({
    page,
    fakePlayApi,
  }) => {
    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    // The page's clock stops, so the game's motion waits for the test.
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(now + 100);
    // The shell's read gets no answer: only the start's answer gives the result.
    fakePlayApi.answer("getSnapshot", { kind: "hang" });
    await page.getByRole("button", { name: TEXT.placeBet }).click();
    // The game was sent the answer's result (ADR-018) and plays its reveal.
    await expect(statusHeading(page)).toHaveText(TEXT.revealing);
    await expect(resultPayout(page)).toHaveCount(0);
    await page.clock.runFor(500);
    await expect(statusHeading(page)).toHaveText(TEXT.won);
  });
});
