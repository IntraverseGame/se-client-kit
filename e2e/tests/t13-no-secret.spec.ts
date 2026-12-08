// T-13 (AC4, W-3, W-4, W-11, W-12, W-85): no secret after a whole session on the
// release bundle, launched through the fragment: a redeem, whose session open
// draws the action key from the seeded random source (W-9), the Snapshot reads,
// a bet and its start, polling, a reload, and the session's end. The scan finds
// no launch code, play token, or key in any channel it reads, and the storage
// it reads holds only what the storage rule allows (storage-rule.ts: the
// evidence store's keys with W-85's closed list, nothing else in any channel).
// The player-started evidence download (W-27) is not built yet, so it is not
// part of this run.

import type { Page } from "@playwright/test";

import { expect, test } from "./harness/player-seed-play.ts";
import { startCalls } from "./harness/player-seed-ui.ts";
import { KEY_DRAW_BYTES } from "./harness/random-stub.ts";
import { advanceUntil, shows } from "./harness/round-play.ts";
import { storageViolation } from "./harness/storage-rule.ts";
import {
  coverHeading,
  launch,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

/** Every storage entry of the tab as the scan's rule reads it. */
const storageViolations = (page: Page): Promise<readonly string[]> =>
  page
    .evaluate(() => ({
      session: Object.entries(sessionStorage).map(
        ([key, value]) => `${key}=${value}`,
      ),
      local: Object.keys(localStorage).length,
      cookie: document.cookie,
    }))
    .then(entries => [
      ...entries.session.flatMap(
        entry => storageViolation("session-storage", entry) ?? [],
      ),
      ...(entries.local === 0 ? [] : ["a localStorage entry"]),
      ...(storageViolation("cookie", entries.cookie) ?? []),
    ]);

test.describe("T-13: no secret", () => {
  test("after a whole session, a reload, and the session's end", async ({
    page,
    fakePlayApi,
    engine,
    secretScan,
    randomDraws,
  }) => {
    // No receipt comes: the round stays `starting`, its start resent.
    engine.noReceipt();
    await launch(page, fakePlayApi, secretScan);
    await expect(
      page.getByRole("button", { name: TEXT.placeBet }),
    ).toBeEnabled();
    // The session's open drew the action key, before any bet (W-9).
    await randomDraws.settled();
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(0);
    expect(
      randomDraws.draws().some(draw => draw.length === KEY_DRAW_BYTES),
    ).toBe(true);
    await page.getByRole("button", { name: TEXT.placeBet }).click();
    await advanceUntil(page, shows(statusHeading(page), TEXT.starting));
    const [bet] = servedFor(fakePlayApi, "startRound");
    expect(bet?.authorized).toBe(true);
    // The start goes out with no token (W-86), and the tab keeps the evidence.
    await expect.poll(() => startCalls(fakePlayApi).length).toBeGreaterThan(0);
    expect(await storageViolations(page)).toEqual([]);
    await page.reload();
    await expect(coverHeading(page)).toHaveText(TEXT.sessionEnded);
    expect(await storageViolations(page)).toEqual([]);
    await secretScan.expectClean();
  });
});
