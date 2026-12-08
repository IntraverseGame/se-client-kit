// VT-17 (specs/verify-page/the-signed-actions.md), the rows for check 10 on the
// canned rounds of the fake verify API (`harness/verify-rounds.ts`): the
// matching round is closed by the vendored signed cancel, so check 10 matches
// and V-6 says the round's key signed the actions; a round with no signed
// action is V-8's `actions-not-checked`; a round of another shape whose check
// 10 matches is `payout-not-recomputed` with the signed path; a replay that
// differs from the signed path names check 10. The recorded Coin Flip rounds
// are in `verify-page-recorded.spec.ts`. The page is the Wrapper's release
// bundle's `verify/` (unmodified).

import type { Page } from "@playwright/test";

import {
  noActionRound,
  replayDisagreesRound,
} from "./harness/verify-actions-rounds.ts";
import {
  expect,
  test,
  verifyPageBuilt,
  VERIFY_PAGE_NOT_BUILT,
} from "./harness/verify-page.ts";
import {
  matchingRound,
  otherShapeRound,
  VERIFY_ROUND_ID,
} from "./harness/verify-rounds.ts";

const heading = (page: Page, name: string): ReturnType<Page["getByRole"]> =>
  page.getByRole("heading", { level: 1, name });

const check10 = (page: Page): ReturnType<Page["locator"]> =>
  page.locator(".vp-check").filter({
    has: page.getByRole("heading", { level: 3, name: "10. Signed actions:" }),
  });

test.beforeAll(() => {
  if (!verifyPageBuilt()) throw new Error(VERIFY_PAGE_NOT_BUILT);
});

test.describe("check 10 on the canned rounds (VT-17)", () => {
  test("the matching round: check 10 matches over the signed cancel, and so does the round", async ({
    page,
    fakeVerifyApi,
    verifyPage,
  }) => {
    fakeVerifyApi.answerEvery(VERIFY_ROUND_ID, {
      kind: "round",
      body: matchingRound(),
    });
    await verifyPage.open(page, VERIFY_ROUND_ID);
    await expect(
      heading(page, "This round matches its evidence"),
    ).toBeVisible();
    const item = check10(page);
    await expect(item.getByRole("heading", { level: 3 })).toContainText(
      "matches",
    );
    await expect(item).toContainText(
      "The round's action key signed these actions",
    );
    await expect(item.locator("ol.vp-actions > li")).toHaveCount(1);
    // A cancel plays no step.
    await expect(item.locator("ol.vp-played")).toHaveCount(0);
    await expect(item.locator("button[aria-expanded]")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await expect(
      item.getByText("That the list is complete is not checked"),
    ).toBeVisible();
    // A cancel alone is item 8's own comparison, and needs no loser.
    await expect(item).toContainText("The closing rules, action 1: ✓matches");
    await expect(item).toContainText(
      "That the list is complete is not checked",
    );
    await expect(page.locator("body")).toContainText(
      "but not that the list of signed actions is complete",
    );
  });

  test("a round with no signed action: actions-not-checked, no retry, no statement", async ({
    page,
    fakeVerifyApi,
    verifyPage,
  }) => {
    fakeVerifyApi.answerEvery(VERIFY_ROUND_ID, {
      kind: "round",
      body: noActionRound(),
    });
    await verifyPage.open(page, VERIFY_ROUND_ID);
    await expect(
      heading(page, "This round's signed actions were not checked"),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Check again" })).toHaveCount(
      0,
    );
    const item = check10(page);
    await expect(item.getByRole("heading", { level: 3 })).toContainText(
      "not checked",
    );
    await expect(item).not.toContainText("action key signed these actions");
  });

  test("a round of another shape whose check 10 matches: payout-not-recomputed, over the signed path", async ({
    page,
    fakeVerifyApi,
    verifyPage,
  }) => {
    fakeVerifyApi.answerEvery(VERIFY_ROUND_ID, {
      kind: "round",
      body: otherShapeRound(),
    });
    await verifyPage.open(page, VERIFY_ROUND_ID);
    await expect(
      heading(page, "This round's payout and status were not recomputed"),
    ).toBeVisible();
    await expect(page.locator("body")).toContainText(
      "are the round's signed path, checked by check 10",
    );
    await expect(
      check10(page).getByRole("heading", { level: 3 }),
    ).toContainText("matches");
    await expect(
      check10(page).locator("button[aria-expanded]"),
    ).toHaveAttribute("aria-expanded", "false");
    await expect(
      check10(page).getByText("not that the ending was legal"),
    ).toBeVisible();
  });

  test("a replay that plays a step the signed path did not: check 10 names both values", async ({
    page,
    fakeVerifyApi,
    verifyPage,
  }) => {
    fakeVerifyApi.answerEvery(VERIFY_ROUND_ID, {
      kind: "round",
      body: replayDisagreesRound(),
    });
    await verifyPage.open(page, VERIFY_ROUND_ID);
    await expect(
      heading(page, "This round does not match its evidence"),
    ).toBeVisible();
    const item = check10(page);
    await expect(item.getByRole("heading", { level: 3 })).toContainText(
      "does not match",
    );
    await expect(
      item.locator(".vp-comparison--mismatch").first(),
    ).toContainText("number of steps");
  });
});
