// T-68, the evidence a tab keeps (RFC-009, W-85, W-89, W-90) in the release
// bundle, against the fake Play API's engine (player-seed-engine.ts):
// - the session-ended page resends a book start that has no receipt, with the
//   stored bytes, to the sessionless route with no token, until it is answered
//   (W-89);
// - a new launch in the same tab finishes that start first ("Finishing your last
//   round"), then deletes the old evidence, then opens its session (W-90);
// - a store that refuses the write refuses the bet, and no round is made (W-85).
// The book start is the `book-on-config` round's (player-seed-round.ts says
// why): a book Snapshot over the config round's commitment, the draw registry's
// domain pinned to it, so the real receipt answers the real start.

import type { Page } from "@playwright/test";

import { expect, test } from "./harness/player-seed-play.ts";
import {
  evidenceOf,
  startCalls,
  storageKeys,
} from "./harness/player-seed-ui.ts";
import { advanceUntil } from "./harness/round-play.ts";
import { fits } from "./harness/turbo-bar.ts";
import {
  coverHeading,
  launch,
  launchAndStart,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

const FINISHING = "Finishing your last round";
const FULL =
  "This browser has no room to keep the record of another round, so no bet was placed. Relaunch the game to clear it.";

/** At `width` by 640, whether neither the bar nor the page scrolls. */
const fitsAt = async (page: Page, width: number): Promise<boolean> => {
  await page.setViewportSize({ width, height: 640 });
  const bar = await fits(page.locator(".se-bar"));
  const pageFits = await page.evaluate(
    () => document.documentElement.scrollHeight <= innerHeight,
  );
  return bar && pageFits;
};

/**
 * How a kept round's controls sit on the card (W-89, decided by the human,
 * 2026-12-11): `full` when each takes the list's width, `row` when they share
 * one row at their own widths.
 */
const keptControls = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const list = document.querySelector(".se-kept ul")?.getBoundingClientRect();
    const boxes = [
      ...document.querySelectorAll(".se-kept li .se-actions > *"),
    ].map(control => control.getBoundingClientRect());
    if (list === undefined || boxes.length === 0) return "none";
    if (boxes.every(box => Math.abs(box.width - list.width) <= 1))
      return "full";
    const tops = boxes.map(box => box.top);
    return Math.max(...tops) - Math.min(...tops) <= 1 ? "row" : "mixed";
  });

test.describe("T-68: an unfinished book start", () => {
  test.use({ seedCaseName: "book-on-config" });

  test("is resent by the session-ended page, with no token, until answered (W-89)", async ({
    page,
    fakePlayApi,
    engine,
    round,
  }) => {
    engine.noReceipt();
    await launchAndStart(page, fakePlayApi);
    await advanceUntil(page, () =>
      Promise.resolve(startCalls(fakePlayApi).length > 0),
    );
    const kept = await evidenceOf(page, round.roundId);
    expect(kept).toMatchObject({ kind: "book" });
    expect(kept).not.toHaveProperty("receipt");
    const first = startCalls(fakePlayApi)[0]?.body;

    engine.answerReceipts();
    await page.reload();
    await expect(coverHeading(page)).toHaveText(TEXT.sessionEnded);
    await advanceUntil(
      page,
      async () =>
        (await evidenceOf(page, round.roundId))?.["receipt"] !== undefined,
    );
    expect(await evidenceOf(page, round.roundId)).toMatchObject({
      receipt: { message: { result: 1 } },
    });
    // The resend is the stored bytes, from a page with no session.
    const calls = startCalls(fakePlayApi);
    expect(calls.at(-1)?.body).toEqual(first);
    for (const call of calls) {
      expect(call).toMatchObject({ hasAuthorization: false, hasCookie: false });
    }
    expect(servedFor(fakePlayApi, "redeemLaunchCode")).toHaveLength(1);
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(1);
  });

  test("is listed on the session-ended card, its controls on one row or, on a narrow card, full width, and neither the bar nor the page scrolls (W-89)", async ({
    page,
    fakePlayApi,
    engine,
  }) => {
    engine.noReceipt();
    await launchAndStart(page, fakePlayApi);
    await advanceUntil(page, () =>
      Promise.resolve(startCalls(fakePlayApi).length > 0),
    );
    await page.reload();
    await expect(coverHeading(page)).toHaveText(TEXT.sessionEnded);
    const card = page.locator(".se-cover");
    await expect(
      card.getByRole("heading", { name: "Rounds kept in this browser" }),
    ).toBeVisible();
    await expect(card.locator(".se-kept li")).toHaveCount(1);
    await expect(page.locator(".se-bar .se-kept")).toHaveCount(0);
    expect(await fitsAt(page, 1280)).toBe(true);
    expect(await keptControls(page)).toBe("row");
    expect(await fitsAt(page, 360)).toBe(true);
    expect(await keptControls(page)).toBe("full");
  });

  test("is finished first by a new launch in the same tab, then the evidence is deleted, then the session opens (W-90)", async ({
    page,
    fakePlayApi,
    engine,
    round,
    secretScan,
  }) => {
    engine.noReceipt();
    await launchAndStart(page, fakePlayApi, secretScan);
    await advanceUntil(page, () =>
      Promise.resolve(startCalls(fakePlayApi).length > 0),
    );
    expect(await storageKeys(page)).toContain(
      `se.evidence.v1.${round.roundId}`,
    );

    // The new launch (a fragment alone would not load the page again): the old
    // start is resent while the page blocks.
    fakePlayApi.redeemAgain();
    await page.goto("about:blank");
    await launch(page, fakePlayApi, secretScan);
    await advanceUntil(
      page,
      async () => (await page.getByText(FINISHING).count()) > 0,
    );
    expect(servedFor(fakePlayApi, "redeemLaunchCode")).toHaveLength(1);
    engine.answerReceipts();
    engine.hideRound();
    await advanceUntil(
      page,
      async () =>
        (await page.getByRole("button", { name: TEXT.placeBet }).count()) > 0,
    );
    await expect(statusHeading(page)).toHaveText(TEXT.idle);

    // Resent first, deleted, then the session: the order of the calls.
    const order = fakePlayApi.served.map(call => call.operationId);
    expect(order.lastIndexOf("submitPlayerStart")).toBeLessThan(
      order.lastIndexOf("redeemLaunchCode"),
    );
    expect(servedFor(fakePlayApi, "redeemLaunchCode")).toHaveLength(2);
    expect(
      (await storageKeys(page)).filter(key =>
        key.startsWith("se.evidence.v1."),
      ),
    ).toEqual([]);
    await secretScan.expectClean();
  });
});

test.describe("T-68: a store that refuses the write", () => {
  test("refuses the bet and makes no round (W-85)", async ({
    page,
    fakePlayApi,
    engine,
  }) => {
    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    await page.evaluate(() => {
      const { setItem } = Storage.prototype;
      Storage.prototype.setItem = function refuse(key: string, value: string) {
        if (key.startsWith("se.evidence")) {
          throw new DOMException("full", "QuotaExceededError");
        }
        setItem.call(this, key, value);
      };
    });
    await page.getByRole("button", { name: TEXT.placeBet }).click();
    await expect(page.getByText(FULL)).toBeVisible();
    expect(engine.bets()).toHaveLength(0);
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(0);
    expect(startCalls(fakePlayApi)).toHaveLength(0);
  });
});
