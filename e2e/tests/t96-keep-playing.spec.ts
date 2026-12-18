// T-96's browser row, the "Keep playing" check (W-106, decision 122, S3), in
// the real Wrapper with the test game (harness/hud-play.ts) granted the HUD:
// 25 real presses on the game's Bet, each a start the Play API refuses
// ("insufficient funds", so the frame stays live and the start is `failed`),
// with no press in the Wrapper's document between them. The 26th start asks
// first, in the Wrapper's dialog: "Keep playing at" and the stake, the game's
// bets since the last press named, the focus on "Stop"; Stop answers it
// `cancelled` and nothing reaches the Play API. Stop keeps the count, so the
// next start asks again; "Keep playing" (after its 1 s guard) lets that one
// through and starts the count over, so the one after it does not ask. The
// presses are real mouse presses; the gap between starts runs on the page's
// clock. A build with no silent consumer is never granted
// (consumer-probe.ts).

import type { Locator, Page } from "@playwright/test";

import { noGrant, silentConsumer } from "./harness/consumer-probe.ts";
import {
  answers,
  centreOf,
  gameFrameOf,
  GRANTED_GAME,
  recordMessages,
  serveHudGame,
  toGame,
} from "./harness/hud-play.ts";
import { expect, test } from "./harness/player-seed-play.ts";
import { launch, servedFor } from "./harness/wrapper-page.ts";

const KEEP_PLAYING_STARTS = 25;

/** A real mouse press at the centre of `target`. */
const clickOn = async (page: Page, target: Locator): Promise<void> => {
  const box = await target.boundingBox();
  if (box === null) throw new Error("the target has no box");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
};

test("after 25 game starts with no press in the Wrapper, the next asks to keep playing", async ({
  context,
  page,
  fakePlayApi,
  browser,
  browserName,
}) => {
  test.skip((await silentConsumer(browser)) === null, noGrant(browserName));
  await recordMessages(context);
  await serveHudGame(context, GRANTED_GAME);
  fakePlayApi.redeemGranting(true);
  fakePlayApi.answerEvery("startRound", {
    kind: "problem",
    vector: "problem-insufficient-funds",
  });
  await launch(page, fakePlayApi);
  await expect(page.locator("main[data-hud]")).toHaveCount(1);
  const bet = await centreOf(await gameFrameOf(page), "#bet");
  const answered = async (): Promise<readonly string[]> =>
    Object.values(answers(await toGame(page)));

  for (let start = 1; start <= KEEP_PLAYING_STARTS; start += 1) {
    // oxlint-disable-next-line no-await-in-loop -- real presses, one at a time
    await page.mouse.click(bet.x, bet.y);
    // oxlint-disable-next-line no-await-in-loop -- each start answered first
    await expect.poll(async () => (await answered()).length).toBe(start);
    // oxlint-disable-next-line no-await-in-loop -- past the 500 ms gap
    await page.clock.runFor(600);
  }
  expect(await answered()).toEqual(
    Array.from({ length: KEEP_PLAYING_STARTS }, () => "failed"),
  );
  expect(servedFor(fakePlayApi, "startRound")).toHaveLength(
    KEEP_PLAYING_STARTS,
  );

  await page.mouse.click(bet.x, bet.y);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Keep playing at");
  await expect(dialog).toContainText("$25.00");
  await expect(dialog).toContainText(
    "The game has placed bets since your last press here.",
  );
  const stop = dialog.getByRole("button", { name: "Stop" });
  await expect(stop).toBeFocused();
  await expect(
    dialog.getByRole("button", { name: "Keep playing" }),
  ).toBeVisible();
  // Stop, by a real press: the start is cancelled, and the count is kept.
  await clickOn(page, stop);
  await expect(dialog).toBeHidden();
  const failed = Array.from({ length: KEEP_PLAYING_STARTS }, () => "failed");
  await expect.poll(answered).toEqual([...failed, "cancelled"]);

  // So the next start asks again; "Keep playing", after the 1 s guard, lets
  // it through and starts the count over: the one after it does not ask.
  await page.clock.runFor(600);
  await page.mouse.click(bet.x, bet.y);
  await expect(dialog).toBeVisible();
  await page.waitForTimeout(1100);
  await clickOn(page, dialog.getByRole("button", { name: "Keep playing" }));
  await expect(dialog).toBeHidden();
  await expect.poll(answered).toEqual([...failed, "cancelled", "failed"]);
  await page.clock.runFor(600);
  await page.mouse.click(bet.x, bet.y);
  await expect
    .poll(answered)
    .toEqual([...failed, "cancelled", "failed", "failed"]);
  await expect(dialog).toBeHidden();
  expect(servedFor(fakePlayApi, "startRound")).toHaveLength(
    KEEP_PLAYING_STARTS + 2,
  );
});
