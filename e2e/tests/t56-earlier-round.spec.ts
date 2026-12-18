// T-56c, the browser row (W-40a, #247): a player reloads with a round in play
// and is launched again. The reload shows the session-ended cover with the
// relaunch line alone and no round (no session was open), and the relaunch,
// whose redeem answer names the earlier round, shows it on the start screen
// with its id and the verify page's link; a relaunch whose answer names none
// shows none; neither page writes to storage. The fake writes the redeem's
// `previousRound` itself (`redeemNaming`): the vendored Play API document does
// not carry the member until the backend ships it, so no run of this file
// proves the backend; the preview project does, once it does.

import type { Page } from "@playwright/test";

import { auditAccessibility } from "./harness/accessibility.ts";
import type { PreviousRoundAnswer } from "./harness/fake-play-types.ts";
import { expect, test } from "./harness/fixtures.ts";
import { storageViolation } from "./harness/storage-rule.ts";
import { fits } from "./harness/turbo-bar.ts";
import {
  coverHeading,
  launch,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

const ROUND_ID = "01927c5e-3a4b-7c8d-9e0f-1a2b3c4d5e6f";
const earlier = (
  status: PreviousRoundAnswer["status"],
  more: Partial<PreviousRoundAnswer> = {},
): PreviousRoundAnswer => ({
  roundId: ROUND_ID,
  status,
  verifyPath: `/verify/v1/rounds/${ROUND_ID}`,
  ...more,
});

const detail = (page: Page) => page.locator(".se-note");

/** The round line's controls share one row (W-40a). */
const controlsShareRow = (page: Page): Promise<boolean> =>
  page.evaluate(() => {
    const middles = [
      ...document.querySelectorAll(
        ".se-round :is(.se-copy, [data-focus-key='verify'], [data-focus-key='download-evidence'])",
      ),
    ].map(control => {
      const box = control.getBoundingClientRect();
      return (box.top + box.bottom) / 2;
    });
    return (
      middles.length > 1 && Math.max(...middles) - Math.min(...middles) <= 1
    );
  });

test.describe("an earlier page's round after a relaunch (W-40a)", () => {
  test("a reload names no round, and the relaunch shows the one the redeem named", async ({
    page,
    fakePlayApi,
  }) => {
    fakePlayApi.answerEvery("getSnapshot", {
      kind: "snapshot",
      vector: "coinflip-idle",
    });
    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);

    // The reload: the code is gone with the page and nothing is redeemed. No
    // session was open, so the cover has the relaunch line alone and no round.
    await page.reload();
    await expect(coverHeading(page)).toHaveText(TEXT.sessionEnded);
    await expect(page.locator(".se-overlay")).not.toContainText(
      "still ends by its rules",
    );
    expect(servedFor(fakePlayApi, "redeemLaunchCode")).toHaveLength(1);
    await expect(page.locator(".se-round-id")).toHaveCount(0);

    // The operator launches again; the backend names the round.
    fakePlayApi.redeemAgain();
    fakePlayApi.redeemNaming(earlier("active"));
    // A fresh navigation: the launch URL differs from the page's by its
    // fragment only, which would not load the page again.
    await page.goto("about:blank");
    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    await expect(detail(page)).toHaveText(
      "A round of yours was in progress when you left. As of launch: in play. Verify it here.",
    );
    await expect(page.locator(".se-round .se-round-id")).toHaveAttribute(
      "title",
      ROUND_ID,
    );
    await expect(
      page.getByRole("link", { name: new RegExp(TEXT.verify, "u") }),
    ).toHaveAttribute(
      "href",
      /\/rounds\/01927c5e-3a4b-7c8d-9e0f-1a2b3c4d5e6f$/u,
    );
    await expect(
      page.getByRole("button", { name: TEXT.placeBet }),
    ).toBeVisible();
    expect(await auditAccessibility(page)).toEqual([]);
    // Nothing of the round is stored (W-40a, W-85): the scan's storage rule
    // (harness/storage-rule.ts) holds for every entry; no evidence is kept here.
    const entries = await page.evaluate(() => ({
      local: Object.entries(localStorage).map(([k, v]) => `${k}=${v}`),
      session: Object.entries(sessionStorage).map(([k, v]) => `${k}=${v}`),
      cookie: document.cookie,
    }));
    // This page played no round, so it kept no evidence either.
    expect(
      [...entries.local, ...entries.session].filter(e =>
        e.startsWith("se.evidence."),
      ),
    ).toEqual([]);
    expect(
      [
        ...entries.local.map(e => storageViolation("local-storage", e)),
        ...entries.session.map(e => storageViolation("session-storage", e)),
        storageViolation("cookie", entries.cookie),
      ].filter(violation => violation !== undefined),
    ).toEqual([]);
  });

  test("a round that ended while the player was away shows its payout and no verdict", async ({
    page,
    fakePlayApi,
  }) => {
    fakePlayApi.answerEvery("getSnapshot", {
      kind: "snapshot",
      vector: "coinflip-idle",
    });
    fakePlayApi.redeemNaming(
      earlier("won", {
        payout: {
          value: "194",
          decimals: 2,
          unit: "EUR",
          normalized: 1.94,
          formatted: "€1.94",
        },
      }),
    );
    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    await expect(detail(page)).toHaveText(
      "As of launch: a round of yours ended while you were away. Payout: 1.94 EUR",
    );
    await expect(page.getByText(TEXT.won)).toHaveCount(0);
  });

  test("a relaunch whose answer names no round shows none", async ({
    page,
    fakePlayApi,
  }) => {
    fakePlayApi.answerEvery("getSnapshot", {
      kind: "snapshot",
      vector: "coinflip-idle",
    });
    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    await expect(detail(page)).toBeHidden();
    await expect(page.locator(".se-round-id")).toHaveCount(0);
  });

  // The line never scrolls inside the status slot (W-40a, decided by the
  // human, 2026-12-11): a phone, the band from 40rem to 62rem, and the
  // one-line bar where the slot was too narrow for its words; its controls
  // keep their full names and share one row.
  for (const width of [320, 800, 992, 1280]) {
    test(`at ${String(width)} by 640 the round's id, copy control, and verify link stay inside the status slot, the controls on one row`, async ({
      page,
      fakePlayApi,
    }) => {
      await page.setViewportSize({ width, height: 640 });
      fakePlayApi.answerEvery("getSnapshot", {
        kind: "snapshot",
        vector: "coinflip-idle",
      });
      fakePlayApi.redeemNaming(earlier("active"));
      await launch(page, fakePlayApi);
      await expect(statusHeading(page)).toHaveText(TEXT.idle);
      await expect(
        page.getByRole("link", { name: /^Verify this round/u }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Copy round ID", exact: true }),
      ).toBeVisible();
      expect(await fits(page.locator(".se-status-slot"))).toBe(true);
      expect(await controlsShareRow(page)).toBe(true);
    });
  }
});
