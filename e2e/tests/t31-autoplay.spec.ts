// T-31's browser row (W-61, RFC-005 section 6): autoplay of a book round, in
// the Wrapper's release bundle against the fake Play API's player-seed engine
// (the `book-on-config` round), with the
// environment configuration's `autoplay` field. The player picks a count of 2
// from the start control's segment; the run's first start goes at once; while
// it runs the segment shows the count left and the status line "Autoplay · 1
// left", and the menu offers no lobby or deposit (W-49f). After the round's
// result the player stops the run: no second start is sent, even once the
// interval has passed, and the menu's links come back.

import { serveEnvironmentConfig } from "./harness/environment-config.ts";
import { expect, seededConfig, test } from "./harness/player-seed-play.ts";
import { advanceUntil, shows } from "./harness/round-play.ts";
import {
  launch,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

/** The run's least interval between a result and the next start. */
const INTERVAL_MS = 2000;

test.describe("T-31: autoplay of book rounds", () => {
  test.use({ seedCaseName: "book-on-config" });

  test("runs a small count, shows it, offers no links while it runs, and stops on the player's stop", async ({
    context,
    page,
    fakePlayApi,
    playApiBaseUrl,
    round,
  }) => {
    // The round's configuration, with autoplay turned on (a later route wins).
    await serveEnvironmentConfig(context, {
      ...seededConfig(playApiBaseUrl, round),
      autoplay: { counts: [2, 5], minIntervalMs: INTERVAL_MS },
    });

    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    const menuLinks = page.locator(".se-menu .se-links a");
    await expect(menuLinks).not.toHaveCount(0);

    await page.getByRole("button", { name: "Autoplay", exact: true }).click();
    await page.getByRole("button", { name: "2 rounds" }).click();
    const stop = page.locator(".se-autoplay--running");
    await expect(stop).toHaveText("1");
    await expect(stop).toHaveAccessibleName(/Stop autoplay/u);
    await expect(page.locator(".se-status")).toContainText("Autoplay · 1 left");
    // The run counts as a call in flight: no lobby, no deposit (W-49f).
    await expect(menuLinks).toHaveCount(0);

    // The round's start runs on the page's clock.
    await advanceUntil(page, shows(statusHeading(page), TEXT.won));
    await expect(menuLinks).toHaveCount(0);
    await stop.click();
    await expect(stop).toHaveCount(0);
    // The interval passes: the stopped run sends no second start.
    await page.clock.runFor(INTERVAL_MS * 2);
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(1);
    await expect(menuLinks).not.toHaveCount(0);
  });
});
