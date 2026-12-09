// T-31's browser row (W-61, RFC-005 section 6): autoplay of a book round, in
// the Wrapper's release bundle against the fake Play API's player-seed engine
// (the `book-on-config` round), with the
// environment configuration's `autoplay` field. The player picks a count of 2
// from the start control's segment; the run's first start goes at once; while
// it runs the segment shows the count left and the status line "Autoplay · 1
// left", and the menu offers no lobby or deposit (W-49f). After the round's
// result the player stops the run: no second start is sent, even once the
// interval has passed, and the menu's links come back. Under a loss limit of
// one bet ("Stop if down by"), a lost round stops the run before the next
// start, which would overshoot it: the status line names the loss limit and no
// second start is sent. Where the configuration requires a loss limit, a count
// chosen without one begins nothing and says why.

import { serveEnvironmentConfig } from "./harness/environment-config.ts";
import { expect, seededConfig, test } from "./harness/player-seed-play.ts";
import { DECIMALS } from "./harness/player-seed-snapshot.ts";
import { advanceUntil, shows } from "./harness/round-play.ts";
import {
  launch,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

/** The run's least interval between a result and the next start. */
const INTERVAL_MS = 2000;

/** Base units as the player types them: display units, no rounding. */
const displayOf = (units: string): string => {
  const scale = 10n ** BigInt(DECIMALS);
  const value = BigInt(units);
  const fraction = (value % scale)
    .toString()
    .padStart(DECIMALS, "0")
    .replace(/0+$/u, "");
  const whole = (value / scale).toString();
  return fraction === "" ? whole : `${whole}.${fraction}`;
};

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

  test("stops before a start that would overshoot the loss limit, and names it", async ({
    context,
    page,
    fakePlayApi,
    playApiBaseUrl,
    round,
    engine,
  }) => {
    engine.loseTheRound();
    await serveEnvironmentConfig(context, {
      ...seededConfig(playApiBaseUrl, round),
      autoplay: { counts: [2, 5], minIntervalMs: INTERVAL_MS },
    });

    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    await page.getByRole("button", { name: "Autoplay", exact: true }).click();
    // A loss limit of exactly one bet: the first round may lose it all.
    await page
      .getByRole("textbox", { name: "Stop if down by" })
      .fill(displayOf(round.stake));
    await page.getByRole("button", { name: "2 rounds" }).click();
    await expect(page.locator(".se-autoplay--running")).toHaveText("1");

    await advanceUntil(page, shows(statusHeading(page), TEXT.lost));
    // Down one bet: a second start could lose a second one, past the limit.
    await page.clock.runFor(INTERVAL_MS * 2);
    await expect(page.locator(".se-autoplay--running")).toHaveCount(0);
    await expect(page.locator(".se-status")).toContainText(
      "Autoplay stopped: loss limit reached",
    );
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(1);
  });

  test("begins no run without a loss limit where the configuration requires one", async ({
    context,
    page,
    fakePlayApi,
    playApiBaseUrl,
    round,
  }) => {
    await serveEnvironmentConfig(context, {
      ...seededConfig(playApiBaseUrl, round),
      autoplay: {
        counts: [2, 5],
        minIntervalMs: INTERVAL_MS,
        requireLossLimit: true,
      },
    });

    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    await page.getByRole("button", { name: "Autoplay", exact: true }).click();
    const loss = page.getByRole("textbox", { name: "Stop if down by" });
    await expect(loss).toHaveAttribute("aria-required", "true");
    await page.getByRole("button", { name: "2 rounds" }).click();
    await expect(page.locator("#se-autoplay-limits-note")).toHaveText(
      "Stop if down by: Set a loss limit to start autoplay.",
    );
    await expect(loss).toHaveAttribute("aria-invalid", "true");
    await expect(loss).toBeFocused();
    await expect(page.locator(".se-autoplay--running")).toHaveCount(0);
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(0);
  });
});
