// T-31's browser row (W-61, RFC-005 section 6): autoplay of a book round, in
// the Wrapper's release bundle against the fake Play API's player-seed engine
// (the `book-on-config` round), turned on by the operator's policy its
// `se.snapshot/2` Snapshots state (`context.autoplay`, the vendored
// `context-autoplay-book` vector's), the only source of autoplay. The player
// picks the policy's first count (10) from the start control's segment; the
// run's first start goes at once; while it runs the segment shows the count
// left and the status line "Autoplay · 9 left", and the menu offers no lobby
// or deposit (W-49f). After the round's result the player stops the run: no
// second start is sent, even once the interval has passed, and the menu's
// links come back. Under a loss limit of one bet ("Stop if down by"), a lost
// round stops the run before the next start, which would overshoot it: the
// status line names the loss limit and no second start is sent. Where the
// policy requires a loss limit, a count chosen without one begins nothing and
// says why. A Snapshot with no policy offers no autoplay, even when the
// environment document carries its deprecated `autoplay` field.

import { statingPolicy, vectorPolicy } from "./harness/autoplay-policy.ts";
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

/** The vendored policy: counts 10, 25, 50, 100; a loss limit required. */
const POLICY = vectorPolicy();
/** The policy with no loss limit required. */
const OPTIONAL = { ...POLICY, requireLossLimit: false };
/** The run's least interval between a result and the next start. */
const INTERVAL_MS = POLICY.minIntervalMs;
/** The policy's first count, as the popover names it. */
const FIRST = POLICY.counts[0] ?? 0;
const COUNT = `${FIRST} rounds`;
/** The count left once the run's first start went. */
const LEFT = String(FIRST - 1);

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

  test("runs the policy's count, shows it, offers no links while it runs, and stops on the player's stop", async ({
    page,
    fakePlayApi,
    engine,
  }) => {
    // The Snapshots state the operator's policy: autoplay is on.
    engine.shapeSnapshots(statingPolicy(OPTIONAL));

    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    const menuLinks = page.locator(".se-menu .se-links a");
    await expect(menuLinks).not.toHaveCount(0);

    await page.getByRole("button", { name: "Autoplay", exact: true }).click();
    await page.getByRole("button", { name: COUNT }).click();
    const stop = page.locator(".se-autoplay--running");
    await expect(stop).toHaveText(LEFT);
    await expect(stop).toHaveAccessibleName(/Stop autoplay/u);
    await expect(page.locator(".se-status")).toContainText(
      `Autoplay · ${LEFT} left`,
    );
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
    page,
    fakePlayApi,
    round,
    engine,
  }) => {
    engine.loseTheRound();
    // The vendored policy as it is: the loss limit it requires is set.
    engine.shapeSnapshots(statingPolicy(POLICY));

    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    await page.getByRole("button", { name: "Autoplay", exact: true }).click();
    // A loss limit of exactly one bet: the first round may lose it all.
    await page
      .getByRole("textbox", { name: "Stop if down by" })
      .fill(displayOf(round.stake));
    await page.getByRole("button", { name: COUNT }).click();
    await expect(page.locator(".se-autoplay--running")).toHaveText(LEFT);

    await advanceUntil(page, shows(statusHeading(page), TEXT.lost));
    // Down one bet: a second start could lose a second one, past the limit.
    await page.clock.runFor(INTERVAL_MS * 2);
    await expect(page.locator(".se-autoplay--running")).toHaveCount(0);
    await expect(page.locator(".se-status")).toContainText(
      "Autoplay stopped: loss limit reached",
    );
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(1);
  });

  test("begins no run without a loss limit where the policy requires one", async ({
    page,
    fakePlayApi,
    engine,
  }) => {
    engine.shapeSnapshots(statingPolicy(POLICY));

    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    await page.getByRole("button", { name: "Autoplay", exact: true }).click();
    const loss = page.getByRole("textbox", { name: "Stop if down by" });
    await expect(loss).toHaveAttribute("aria-required", "true");
    await page.getByRole("button", { name: COUNT }).click();
    await expect(page.locator("#se-autoplay-limits-note")).toHaveText(
      "Stop if down by: Set a loss limit to start autoplay.",
    );
    await expect(loss).toHaveAttribute("aria-invalid", "true");
    await expect(loss).toBeFocused();
    await expect(page.locator(".se-autoplay--running")).toHaveCount(0);
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(0);
  });

  test("offers no autoplay when the Snapshot states no policy, even with the environment document's deprecated field", async ({
    context,
    page,
    fakePlayApi,
    playApiBaseUrl,
    round,
  }) => {
    // The released shape of the deprecated field: accepted, and ignored (a
    // later route wins). The engine's Snapshots state no policy.
    await serveEnvironmentConfig(context, {
      ...seededConfig(playApiBaseUrl, round),
      autoplay: { counts: [2, 5], minIntervalMs: 2000 },
    });

    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    await expect(
      page.getByRole("button", { name: "Autoplay", exact: true }),
    ).toHaveCount(0);
    await expect(page.locator(".se-autoplay")).toHaveCount(0);
  });
});
