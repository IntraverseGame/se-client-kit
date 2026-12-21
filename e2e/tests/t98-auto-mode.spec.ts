// T-98's browser row (W-104, W-61): the vertical controller's Manual / Auto
// switch, in a book session (the `book-on-config` round) whose Snapshots state
// the operator's autoplay policy (harness/autoplay-policy.ts, the vendored
// vector's: counts 10, 25, 50, 100). The reference game is made to name the
// vertical controller (harness/game-with-controller.ts); at 1280 by 720 the
// switch shows Manual first and the start control places a bet. Auto shows the
// run's settings, the two limit fields and the counts, and the start control
// reads "Start autoplay". A press then begins a run: the start control is
// joined by the run's stop, "Stop autoplay, Autoplay · 9 left", the settings
// give way, and the switch is locked while the run goes, on Auto. The player's
// stop ends the run: no second start goes, and the switch is free again. A
// policy that requires a loss limit begins no run without one. A Snapshot
// that states no policy has no switch. Every browser project.

import type { Page } from "@playwright/test";

import { statingPolicy, vectorPolicy } from "./harness/autoplay-policy.ts";
import { gameWithController } from "./harness/game-with-controller.ts";
import { expect, test } from "./harness/player-seed-play.ts";
import { advanceUntil, shows } from "./harness/round-play.ts";
import {
  launch,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

/** The vendored policy; its first count is the run's, its interval the pace. */
const POLICY = vectorPolicy();
/** The same, with no loss limit required. */
const OPTIONAL = { ...POLICY, requireLossLimit: false };
const FIRST = POLICY.counts[0] ?? 0;

const manual = (page: Page): ReturnType<Page["getByRole"]> =>
  page.getByRole("button", { name: "Manual", exact: true });
const auto = (page: Page): ReturnType<Page["getByRole"]> =>
  page.getByRole("button", { name: "Auto", exact: true });
const settings = (page: Page): ReturnType<Page["locator"]> =>
  page.locator(".se-auto-panel");

test.describe("T-98: the Manual / Auto switch", () => {
  test.use({ seedCaseName: "book-on-config" });

  test.beforeEach(async ({ page, context }) => {
    await gameWithController(context, "vertical", { overlap: true });
    await page.setViewportSize({ width: 1280, height: 720 });
  });

  test("shows Manual first, and Auto shows the run's settings", async ({
    page,
    fakePlayApi,
    engine,
  }) => {
    engine.shapeSnapshots(statingPolicy(OPTIONAL));
    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);

    await expect(manual(page)).toHaveAttribute("aria-pressed", "true");
    await expect(auto(page)).toHaveAttribute("aria-pressed", "false");
    await expect(settings(page)).toBeHidden();
    await expect(page.locator(".se-start__label")).toHaveText(TEXT.placeBet);

    await auto(page).click();
    await expect(auto(page)).toHaveAttribute("aria-pressed", "true");
    await expect(settings(page)).toBeVisible();
    await expect(
      page.getByRole("textbox", { name: "Stop if down by" }),
    ).toBeVisible();
    await expect(
      page.getByRole("textbox", { name: "Stop if up by" }),
    ).toBeVisible();
    const counts = page.getByRole("group", { name: "Rounds" });
    await expect(counts.getByRole("button")).toHaveText(
      POLICY.counts.map(String),
    );
    await expect(
      page.getByRole("button", { name: `${String(FIRST)} rounds` }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".se-start__label")).toHaveText("Start autoplay");
    // Nothing was bet by choosing a mode.
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(0);

    await manual(page).click();
    await expect(settings(page)).toBeHidden();
    await expect(page.locator(".se-start__label")).toHaveText(TEXT.placeBet);
  });

  test("a press in Auto begins a run, the switch is locked while it goes, and the stop ends it", async ({
    page,
    fakePlayApi,
    engine,
  }) => {
    engine.shapeSnapshots(statingPolicy(OPTIONAL));
    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    await auto(page).click();
    await page.locator(".se-start").click();

    const stop = page.locator(".se-autoplay--running");
    await expect(stop).toHaveAccessibleName(
      `Stop autoplay, Autoplay · ${String(FIRST - 1)} left`,
    );
    // The run holds the switch on Auto, with its settings out of the way.
    await expect(manual(page)).toBeDisabled();
    await expect(auto(page)).toBeDisabled();
    await expect(auto(page)).toHaveAttribute("aria-pressed", "true");
    await expect(settings(page)).toBeHidden();

    await advanceUntil(page, shows(statusHeading(page), TEXT.won));
    await expect(manual(page)).toBeDisabled();
    await stop.click();
    await expect(stop).toHaveCount(0);
    await expect(manual(page)).toBeEnabled();
    await expect(auto(page)).toBeEnabled();
    // The interval passes: the stopped run sends no second start.
    await page.clock.runFor(POLICY.minIntervalMs * 2);
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(1);
  });

  test("a policy that requires a loss limit begins no run without one", async ({
    page,
    fakePlayApi,
    engine,
  }) => {
    engine.shapeSnapshots(statingPolicy(POLICY));
    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    await auto(page).click();
    await page.locator(".se-start").click();
    await expect(page.locator("#se-autoplay-limits-note")).toHaveText(
      "Stop if down by: Set a loss limit to start autoplay.",
    );
    await expect(page.locator(".se-autoplay--running")).toHaveCount(0);
    await expect(auto(page)).toBeEnabled();
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(0);
  });

  test("a Snapshot that states no policy has no switch", async ({
    page,
    fakePlayApi,
  }) => {
    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    await expect(page.locator(".se-start")).toBeVisible();
    await expect(page.locator(".se-mode")).toHaveCount(0);
  });
});
