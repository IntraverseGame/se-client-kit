// T-27 and T-34 (W-57 "Overflow stays in the bar", RFC-005): the status slot
// takes a tab stop exactly while its text overflows, in a controller the game
// named; in the default bar's pills it is unseen (W-57), so it never takes
// one, whatever its words, with no change of the bar's height, in the real
// layout of every browser project. In a box of 320 CSS pixels, the narrowest
// the Wrapper supports, a loss's result shows; at three times the text size of
// the slot's words (a text-only zoom) the unseen slot still takes no tab stop,
// nor when a typed error joins the result, and the bar keeps its height.

import type { Frame } from "@playwright/test";

import { embedWrapper, serveListing } from "./harness/operator-page.ts";
import { expect, seededConfig, test } from "./harness/player-seed-play.ts";
import { checkMove } from "./harness/player-seed-ui.ts";
import { advanceUntil } from "./harness/round-play.ts";
import { TEXT, WRAPPER_PAGE } from "./harness/wrapper-page.ts";

/**
 * Three times the size of the slot's words alone, through the CSSOM (the page's
 * CSP allows it): a root text size would scale the slot with them.
 */
const tripleText = (): void => {
  const sheet = document.styleSheets[0];
  sheet?.insertRule(
    ".se-status-slot * { font-size: 3rem; }",
    sheet.cssRules.length,
  );
};

const heading = (frame: Frame): ReturnType<Frame["locator"]> =>
  frame.locator(".se-status h1");

test("the pills' unseen status slot takes no tab stop, and the bar's height stays", async ({
  context,
  page,
  fakePlayApi,
  playApiBaseUrl,
  engine,
  round,
}) => {
  await serveListing(context, seededConfig(playApiBaseUrl, round));
  engine.loseTheRound();
  const frame = await embedWrapper(page, fakePlayApi.launchUrl(WRAPPER_PAGE), {
    box: { width: 320, height: 900 },
  });
  await expect(heading(frame)).toHaveText(TEXT.idle);
  await frame.getByRole("button", { name: TEXT.placeBet }).click();
  const game = frame.locator("iframe:not([inert])");
  await advanceUntil(page, () => game.isVisible());
  checkMove(fakePlayApi, engine, round);
  await frame
    .frameLocator("iframe")
    .getByRole("button", { name: "Tails" })
    .click();
  await expect(heading(frame)).toHaveText(TEXT.lost);
  const slot = frame.locator(".se-status-slot");
  // In the default bar's pills the status is unseen (W-57): whatever its
  // words, it never takes a tab stop.
  await expect(slot).not.toHaveAttribute("tabindex");
  await frame.evaluate(tripleText);
  await expect(slot).not.toHaveAttribute("tabindex");
  const bar = frame.locator(".se-bar");
  const before = await bar.boundingBox();
  // The next start is refused: the error joins the result.
  fakePlayApi.answer("startRound", {
    kind: "problem",
    vector: "problem-insufficient-funds",
  });
  await frame.getByRole("button", { name: TEXT.playAgain }).click();
  await expect(frame.locator(".se-alert")).toContainText(
    "Add funds or lower your bet.",
  );
  await expect(slot).not.toHaveAttribute("tabindex");
  expect((await bar.boundingBox())?.height).toBe(before?.height);
});
