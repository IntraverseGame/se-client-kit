// VT-28 (specs/verify-page.md, V-42 to V-45): the verifier status page in a
// browser, under the release bundle's own policy: every state with axe in both
// color schemes and at the narrow widths, the links between the two pages, the
// refresh, the retry, and no policy violation.

import type { Page } from "@playwright/test";

import { auditAccessibility } from "./harness/accessibility.ts";
import { recordViolations } from "./harness/csp-violations.ts";
import type { VerifyAnswer } from "./harness/fake-verify-api.ts";
import {
  mismatchStatus,
  REPORTED_AT,
  statusIn,
} from "./harness/verifier-status.ts";
import {
  expect,
  test,
  verifyPageBuilt,
  verifyUrl,
  VERIFY_PAGE_NOT_BUILT,
  VERIFY_STATUS_URL,
} from "./harness/verify-page.ts";
import { matchingRound, VERIFY_ROUND_ID } from "./harness/verify-rounds.ts";

const h1 = (page: Page): ReturnType<Page["locator"]> => page.locator("h1");

const overflow = (page: Page): Promise<number> =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );

const STATES: readonly (readonly [string, VerifyAnswer, string])[] = [
  [
    "ok",
    { kind: "round", body: statusIn("ok") },
    "The verifier reports no open mismatch",
  ],
  [
    "mismatch",
    { kind: "round", body: mismatchStatus(73) },
    "Some public evidence does not recompute",
  ],
  [
    "starting",
    { kind: "round", body: statusIn("starting") },
    "The first full check is still running",
  ],
  [
    "stale",
    { kind: "round", body: statusIn("stale") },
    "The result is out of date",
  ],
  [
    "degraded",
    { kind: "round", body: statusIn("degraded") },
    "Some rounds cannot be checked now",
  ],
  ["a 503", { kind: "error", status: 503 }, "Status unavailable"],
  ["an unreadable body", { kind: "unreadable" }, "Status unavailable"],
  ["no answer", { kind: "abort" }, "Status unavailable"],
];

test.beforeAll(() => {
  if (!verifyPageBuilt()) throw new Error(VERIFY_PAGE_NOT_BUILT);
});

test.use({ verifyPolicy: true });

test.describe("the verifier status page (VT-28)", () => {
  for (const [name, answer, heading] of STATES) {
    test(`${name}: passes axe in both schemes and never scrolls sideways`, async ({
      page,
      fakeVerifyApi,
      verifyPage: _page,
    }) => {
      const violations = await recordViolations(page);
      fakeVerifyApi.answerStatus(answer);
      await page.clock.setFixedTime(REPORTED_AT);
      await page.goto(VERIFY_STATUS_URL);
      await expect(h1(page)).toHaveText(heading);
      for (const colorScheme of ["light", "dark"] as const) {
        // oxlint-disable-next-line no-await-in-loop -- one page, audited in each scheme in turn
        await page.emulateMedia({ colorScheme });
        // oxlint-disable-next-line no-await-in-loop -- audited in that scheme
        expect(await auditAccessibility(page)).toEqual([]);
      }
      for (const size of [
        { width: 390, height: 844 },
        { width: 320, height: 700 },
        { width: 640, height: 360 },
      ]) {
        // oxlint-disable-next-line no-await-in-loop -- one window, resized in turn
        await page.setViewportSize(size);
        // oxlint-disable-next-line no-await-in-loop -- measured at that size
        expect(await overflow(page)).toBe(0);
      }
      expect(await violations.read()).toEqual([]);
    });
  }

  test("a listed round opens its verify page, which links back", async ({
    page,
    fakeVerifyApi,
    verifyPage: _page,
  }) => {
    fakeVerifyApi.answerStatus({ kind: "round", body: mismatchStatus() });
    fakeVerifyApi.answerEvery(VERIFY_ROUND_ID, {
      kind: "round",
      body: matchingRound(),
    });
    await page.goto(VERIFY_STATUS_URL);
    await expect(page.locator("li a")).toHaveCount(2);
    await page.getByRole("link", { name: VERIFY_ROUND_ID }).click();
    await expect(page).toHaveURL(verifyUrl(VERIFY_ROUND_ID));
    await expect(h1(page)).toContainText("This round matches its evidence");
    await page
      .getByRole("link", { name: "See the status of the continuous check" })
      .click();
    await expect(page).toHaveURL(VERIFY_STATUS_URL);
    await page.getByRole("link", { name: "Verify a round" }).click();
    await expect(page).toHaveURL(verifyUrl());
  });

  test("refreshes on its own and drops the answer when a refresh fails", async ({
    page,
    fakeVerifyApi,
    verifyPage: _page,
  }) => {
    await page.clock.install({ time: REPORTED_AT });
    fakeVerifyApi.answerStatus({ kind: "round", body: statusIn("ok") });
    await page.goto(VERIFY_STATUS_URL);
    await expect(h1(page)).toHaveText("The verifier reports no open mismatch");
    await expect(page.getByText("the newest round it knows")).toBeVisible();
    expect(fakeVerifyApi.statusReads()).toBe(1);
    await page.clock.runFor(20_000);
    await expect(
      page.getByText(/^Last answer: [12]\d seconds ago/u),
    ).toBeVisible();
    expect(fakeVerifyApi.statusReads()).toBe(1);
    fakeVerifyApi.answerStatus({ kind: "error", status: 503 });
    await page.clock.runFor(15_000);
    await expect(h1(page)).toHaveText("Status unavailable");
    await expect(page.locator("dl")).toHaveCount(0);
    await expect(page.getByText("It is not shown")).toBeVisible();

    fakeVerifyApi.answerStatus({ kind: "round", body: statusIn("ok") });
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(h1(page)).toHaveText("The verifier reports no open mismatch");
    await expect(h1(page)).toBeFocused();
  });
});
