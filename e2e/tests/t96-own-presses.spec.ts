// T-96's browser row, the Wrapper's own presses (W-106): the real Wrapper's
// `createDomActivation`, installed for a granted session, never lends a press
// in the Wrapper's own document to the game. The test game (harness/hud-play.ts)
// sends a `start` on the test's cue, with no press of its own, every 50 ms for
// 150 ms right after each press (under the rate bound of W-105):
// - a held press on the menu button (`pointerdown`, no `click` yet), its
//   release, and a Space key press on it (Space activates on `keyup`) each
//   answer those starts `no_activation`, and no round is started;
// - so does a tap on the menu with touch (`touchend`);
// - a drag from the armed-stake chip released over the game's frame (its
//   `pointerup` lands in the frame's document) leaves no mark standing: the
//   player's next press in the frame starts a round;
// - a press on the chip, then Space, starts no round either: the bar is hidden
//   while granted, and its hidden start control takes no key (W-108; the bug
//   this run found, fixed in the Wrapper).
// Between a measured press and its starts the test sends real input only
// (hud-play.ts says why). The fake answers every start "insufficient funds",
// so a start the Wrapper accepts reaches the Play API and is answered
// `failed`. Firefox has no silent consumer, so it is never granted (W-104):
// t96-grant.spec.ts covers it.

import type { Page } from "@playwright/test";

import { noGrant, silentConsumer } from "./harness/consumer-probe.ts";
import type { FakePlayApi } from "./harness/fake-play-types.ts";
import {
  answers,
  centreOf,
  type Cue,
  fromGame,
  gameFrameOf,
  GRANTED_GAME,
  ofType,
  recordMessages,
  serveHudGame,
  toGame,
} from "./harness/hud-play.ts";
import { expect, test } from "./harness/player-seed-play.ts";
import { launch, servedFor } from "./harness/wrapper-page.ts";

type Point = { readonly x: number; readonly y: number };

type Session = {
  readonly cue: Cue;
  readonly menu: Point;
  readonly chip: Point;
  readonly bet: Point;
};

/** A granted session of the cued test game, every start answered 422. */
const open = async (
  page: Page,
  fakePlayApi: FakePlayApi,
  cued: boolean,
): Promise<Session> => {
  const cue = await serveHudGame(page.context(), {
    ...GRANTED_GAME,
    cue: cued,
  });
  await recordMessages(page.context());
  fakePlayApi.redeemGranting(true);
  fakePlayApi.answerEvery("startRound", {
    kind: "problem",
    vector: "problem-insufficient-funds",
  });
  await launch(page, fakePlayApi);
  await expect(page.locator("main[data-hud]")).toHaveCount(1);
  const frame = await page.locator("iframe").boundingBox();
  const bet = await centreOf(await gameFrameOf(page), "#bet");
  return {
    cue,
    menu: await centreOf(page, ".se-menu-button"),
    chip: await centreOf(page, ".se-stake-chip"),
    bet: { x: (frame?.x ?? 0) + bet.x, y: (frame?.y ?? 0) + bet.y },
  };
};

/** The game sends a `start` every 50 ms for 150 ms; then the cue rests. */
const burst = async (page: Page, cue: Cue): Promise<void> => {
  cue.value = "start";
  await page.waitForTimeout(150);
  cue.value = "idle";
  await page.waitForTimeout(150);
};

/** The answers to the game's starts so far, in the order they were sent. */
const startAnswers = async (page: Page): Promise<readonly string[]> => {
  const answered = answers(await toGame(page));
  return ofType(await fromGame(page), "start").map(
    start => answered[String(start["id"])] ?? "none",
  );
};

test.describe("T-96: the Wrapper's own presses lend the game nothing", () => {
  test.beforeEach(async ({ browser, browserName }) => {
    test.skip((await silentConsumer(browser)) === null, noGrant(browserName));
  });

  test("a held press, its release, and a Space key press lend no start; the player's press in the frame does", async ({
    page,
    fakePlayApi,
  }) => {
    const { cue, menu, bet } = await open(page, fakePlayApi, true);

    // Held on the menu button: `pointerdown` marks the activation.
    await page.mouse.move(menu.x, menu.y);
    await page.mouse.down();
    await burst(page, cue);
    // Released: the click is the Wrapper's, then consumed.
    await page.mouse.up();
    await burst(page, cue);
    // Focus is on the menu button: Space closes the menu on its `keyup`.
    await page.keyboard.press("Space");
    await burst(page, cue);
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(0);

    // No mark stands: the player's own press in the frame starts a round.
    await page.mouse.click(bet.x, bet.y);
    await expect
      .poll(() => servedFor(fakePlayApi, "startRound").length)
      .toBe(1);
    const answered = await startAnswers(page);
    // At least two starts in each of the three windows, all refused.
    expect(answered.length).toBeGreaterThanOrEqual(7);
    expect(answered.slice(0, -1)).toEqual(
      answered.slice(0, -1).map(() => "no_activation"),
    );
    expect(answered.at(-1)).toBe("failed");
  });

  test("a drag from the chip released over the frame leaves no mark: the next press in the frame starts", async ({
    page,
    fakePlayApi,
  }) => {
    const { chip, bet } = await open(page, fakePlayApi, false);
    // Down on the chip, up over the game's frame: no `click` in the Wrapper.
    await page.mouse.move(chip.x, chip.y);
    await page.mouse.down();
    await page.mouse.move(bet.x, bet.y, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    await page.mouse.click(bet.x, bet.y);
    await expect
      .poll(() => servedFor(fakePlayApi, "startRound").length)
      .toBe(1);
    expect(await startAnswers(page)).toEqual(["failed"]);
  });

  test.describe("touch", () => {
    test.use({ hasTouch: true });

    test("a tap on the menu lends the game nothing; a tap in the frame starts", async ({
      page,
      fakePlayApi,
    }) => {
      const { cue, menu, bet } = await open(page, fakePlayApi, true);
      await page.touchscreen.tap(menu.x, menu.y);
      await burst(page, cue);
      await page.touchscreen.tap(menu.x, menu.y);
      await burst(page, cue);
      expect(servedFor(fakePlayApi, "startRound")).toHaveLength(0);

      await page.touchscreen.tap(bet.x, bet.y);
      await expect
        .poll(() => servedFor(fakePlayApi, "startRound").length)
        .toBe(1);
      const answered = await startAnswers(page);
      expect(answered.length).toBeGreaterThanOrEqual(5);
      expect(answered.slice(0, -1)).toEqual(
        answered.slice(0, -1).map(() => "no_activation"),
      );
      expect(answered.at(-1)).toBe("failed");
    });
  });

  test("a press on the armed-stake chip, then Space, places no bet", async ({
    page,
    fakePlayApi,
  }) => {
    const { chip } = await open(page, fakePlayApi, false);
    await page.mouse.click(chip.x, chip.y);
    await page.keyboard.press("Space");
    // Long enough for a start and its call (both are immediate when taken).
    await page.waitForTimeout(500);
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(0);
    expect(fakePlayApi.served.map(entry => entry.operationId)).not.toContain(
      "submitPlayerStart",
    );
  });
});
