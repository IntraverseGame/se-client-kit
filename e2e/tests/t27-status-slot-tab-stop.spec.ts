// T-27 and T-34 (W-57 "Overflow stays in the bar", RFC-005): the status slot
// takes a tab stop exactly while its text overflows, in a controller the game
// named; in the default bar's pills it is unseen (W-57), so it never takes
// one, whatever its words, in the real layout of every browser project, and
// the bar's height stays. In the pills, a loss in a box of 320 CSS pixels,
// the narrowest the Wrapper supports: at three times the text size of the
// slot's words (a text-only zoom) the unseen slot takes no tab stop, nor when
// a typed error joins the result. In the vertical controller, at 1280 by 720:
// the loss fits, no tab stop; at three times the text size it overflows, a
// tab stop, kept when the typed error joins it.

import type { BrowserContext, Frame, Page } from "@playwright/test";

import type { FakePlayApi } from "./harness/fake-play-types.ts";
import { gameWithController } from "./harness/game-with-controller.ts";
import { embedWrapper, serveListing } from "./harness/operator-page.ts";
import type { SeededEngine } from "./harness/player-seed-engine-types.ts";
import { expect, seededConfig, test } from "./harness/player-seed-play.ts";
import type { SeedCase } from "./harness/player-seed-round.ts";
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

/** The fixtures a loss is played with. */
type Played = {
  readonly context: BrowserContext;
  readonly page: Page;
  readonly fakePlayApi: FakePlayApi;
  readonly playApiBaseUrl: string;
  readonly engine: SeededEngine;
  readonly round: SeedCase;
};

/** A loss shown in a box of `box`, its game's `hello` naming `controller`. */
const lostIn = async (
  { context, page, fakePlayApi, playApiBaseUrl, engine, round }: Played,
  box: { readonly width: number; readonly height: number },
  controller?: string,
): Promise<Frame> => {
  if (controller !== undefined) await gameWithController(context, controller);
  await serveListing(context, seededConfig(playApiBaseUrl, round));
  engine.loseTheRound();
  const frame = await embedWrapper(page, fakePlayApi.launchUrl(WRAPPER_PAGE), {
    box,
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
  return frame;
};

/** The next start is refused: the error joins the result. */
const refuseNext = async (
  frame: Frame,
  fakePlayApi: FakePlayApi,
): Promise<void> => {
  fakePlayApi.answer("startRound", {
    kind: "problem",
    vector: "problem-insufficient-funds",
  });
  await frame.getByRole("button", { name: TEXT.playAgain }).click();
  await expect(frame.locator(".se-alert")).toContainText(
    "Add funds or lower your bet.",
  );
};

test("the pills' unseen status slot takes no tab stop, and the bar's height stays", async ({
  context,
  page,
  fakePlayApi,
  playApiBaseUrl,
  engine,
  round,
}) => {
  const frame = await lostIn(
    { context, page, fakePlayApi, playApiBaseUrl, engine, round },
    { width: 320, height: 900 },
  );
  const slot = frame.locator(".se-status-slot");
  // In the default bar's pills the status is unseen (W-57): whatever its
  // words, it never takes a tab stop.
  await expect(slot).not.toHaveAttribute("tabindex");
  await frame.evaluate(tripleText);
  await expect(slot).not.toHaveAttribute("tabindex");
  const bar = frame.locator(".se-bar");
  const before = await bar.boundingBox();
  await refuseNext(frame, fakePlayApi);
  await expect(slot).not.toHaveAttribute("tabindex");
  expect((await bar.boundingBox())?.height).toBe(before?.height);
});

test("in a controller the game names, the status slot takes its tab stop while it overflows, and the bar's height stays", async ({
  context,
  page,
  fakePlayApi,
  playApiBaseUrl,
  engine,
  round,
}) => {
  const frame = await lostIn(
    { context, page, fakePlayApi, playApiBaseUrl, engine, round },
    { width: 1280, height: 720 },
    "vertical",
  );
  await expect(
    frame.locator('.se-main[data-controller="vertical"]'),
  ).toHaveCount(1);
  const slot = frame.locator(".se-status-slot");
  // The result fits: no tab stop.
  await expect(slot).not.toHaveAttribute("tabindex");
  // Three times the size of its words: the result no longer fits.
  await frame.evaluate(tripleText);
  await expect(slot).toHaveAttribute("tabindex", "0");
  const bar = frame.locator(".se-bar");
  const before = await bar.boundingBox();
  await refuseNext(frame, fakePlayApi);
  await expect(slot).toHaveAttribute("tabindex", "0");
  expect((await bar.boundingBox())?.height).toBe(before?.height);
});
