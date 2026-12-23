// T-95's rows for the vertical controller's toasts and the operator's window
// (W-104): they stand at the bottom of what the player sees, not of the page. In
// an iframe much taller than the window, an alert raised at the page's top or
// after a scroll is in view, taking the focus scrolls nothing, and it follows
// every scroll, also while the iframe fills the window. In a page shorter than
// the column, the page's own scroll moves them nowhere. Every browser project.

import type { Locator } from "@playwright/test";

import { gameWithController } from "./harness/game-with-controller.ts";
import { embedWrapper, serveListing } from "./harness/operator-page.ts";
import { expect, seededConfig, test } from "./harness/player-seed-play.ts";
import { launch, WRAPPER_PAGE } from "./harness/wrapper-page.ts";

/** Waits until `toasts` end just above the bottom edge of a window this tall. */
const standAtEdge = (toasts: Locator, windowHeight: number): Promise<void> =>
  expect
    .poll(async () => {
      const box = await toasts.boundingBox();
      if (box === null) return "not drawn";
      const gap = windowHeight - (box.y + box.height);
      return gap >= 0 && gap < 24 ? "at the edge" : gap;
    })
    .toBe("at the edge");

// Wide enough for the overlay's column to float in so tall an iframe.
const WINDOW = { width: 2720, height: 600 };
const BOX = { width: 2700, height: 2000 };

for (const [controller, docking] of [
  ["vertical", "dock"],
  ["vertical-overlay", "float"],
] as const) {
  for (const from of [0, 1000]) {
    test(`${controller}: an alert raised ${String(from)} px down a tall iframe is in view, moves nothing, and follows the scroll`, async ({
      context,
      page,
      fakePlayApi,
      playApiBaseUrl,
      round,
    }) => {
      await page.setViewportSize(WINDOW);
      await gameWithController(context, controller);
      await serveListing(context, seededConfig(playApiBaseUrl, round));
      const frame = await embedWrapper(
        page,
        fakePlayApi.launchUrl(WRAPPER_PAGE),
        { box: BOX },
      );
      await expect(
        frame.locator(
          `.se-main[data-controller="vertical"][data-bar="${docking}"]`,
        ),
      ).toHaveCount(1);
      const toasts = frame.locator(".se-lines");
      const scrollTo = async (top: number): Promise<void> => {
        await page.evaluate(y => {
          globalThis.scrollTo(0, y);
        }, top);
        await standAtEdge(toasts, WINDOW.height);
      };
      await scrollTo(from);
      fakePlayApi.answer("startRound", {
        kind: "problem",
        vector: "problem-insufficient-funds",
      });
      // By script: a pointer's click would scroll to the button first.
      await frame.locator(".se-start").evaluate((start: HTMLElement) => {
        start.click();
      });
      const alert = frame.locator(".se-alert");
      await expect(alert).toContainText("Add funds or lower your bet.");
      await expect(alert.getByRole("heading")).toBeFocused();
      await standAtEdge(toasts, WINDOW.height);
      expect(await page.evaluate(() => scrollY)).toBe(from);
      for (const top of [150, 250, 700, 1000, 1300, 400, 0]) {
        // oxlint-disable-next-line no-await-in-loop -- one scroll after another
        await scrollTo(top);
      }
    });
  }
}

test("vertical: the page's own scroll does not move the toasts", async ({
  page,
  context,
  fakePlayApi,
}) => {
  await gameWithController(context, "vertical");
  await page.setViewportSize({ width: 1280, height: 400 });
  await launch(page, fakePlayApi);
  await expect(
    page.locator('.se-main[data-controller="vertical"]'),
  ).toHaveCount(1);
  const toasts = page.locator(".se-lines");
  await standAtEdge(toasts, 400);
  const before = await toasts.boundingBox();
  await page.evaluate(async () => {
    globalThis.scrollTo(0, document.documentElement.scrollHeight);
    // Two frames: an observer's report comes after the first.
    await new Promise(resolve => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    });
  });
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(20);
  expect(await toasts.boundingBox()).toEqual(before);
});
