// VT-22 (specs/verify-page/the-look.md): the look in a browser, on a matching,
// a mismatching, and a book round: a check toggled by keyboard, axe with every
// panel open in both color schemes, no horizontal scroll at the narrow widths,
// and every panel visible in print.

import type { Page } from "@playwright/test";

import { auditAccessibility } from "./harness/accessibility.ts";
import {
  BOOK_ROUND_ID,
  bookRound,
  bookRoundWithTable,
  tamperedBookRound,
} from "./harness/verify-book-rounds.ts";
import {
  expect,
  openEveryCheck,
  test,
  verifyPageBuilt,
  VERIFY_PAGE_NOT_BUILT,
} from "./harness/verify-page.ts";
import {
  matchingRound,
  tamperedRound,
  VERIFY_ROUND_ID,
} from "./harness/verify-rounds.ts";

const NARROW = [
  { width: 390, height: 844 },
  { width: 320, height: 700 },
  { width: 640, height: 360 },
] as const;

type Round = {
  readonly name: string;
  readonly body: () => Readonly<Record<string, unknown>>;
};

const CONFIG_ROUNDS: readonly Round[] = [
  { name: "a match", body: matchingRound },
  { name: "a mismatch", body: () => tamperedRound(5) },
];

const BOOK_ROUNDS: readonly Round[] = [
  { name: "a book match", body: () => bookRoundWithTable() },
  { name: "a book round", body: () => bookRound("book-lifecycle-won") },
  {
    name: "a book mismatch",
    body: () => tamperedBookRound("book-lifecycle-won", 5),
  },
];

const toggles = (page: Page): ReturnType<Page["locator"]> =>
  page.locator("button[aria-expanded]");

const settled = async (page: Page): Promise<void> => {
  await expect(toggles(page).first()).toBeVisible();
};

const overflow = (page: Page): Promise<number> =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );

const expectNoOverflow = async (page: Page): Promise<void> => {
  for (const size of NARROW) {
    // oxlint-disable-next-line no-await-in-loop -- one window, resized in turn
    await page.setViewportSize(size);
    // oxlint-disable-next-line no-await-in-loop -- measured at that size
    expect(await overflow(page)).toBe(0);
  }
};

const lookOf = (roundId: string, rounds: readonly Round[]): void => {
  for (const { name, body } of rounds) {
    test.describe(name, () => {
      test.beforeEach(({ fakeVerifyApi }) => {
        fakeVerifyApi.answerEvery(roundId, { kind: "round", body: body() });
      });

      for (const colorScheme of ["light", "dark"] as const) {
        test(`passes axe in ${colorScheme} with every panel open`, async ({
          page,
          verifyPage,
        }) => {
          await page.emulateMedia({ colorScheme });
          await verifyPage.open(page, roundId);
          await settled(page);
          expect(await auditAccessibility(page)).toEqual([]);
          await openEveryCheck(page);
          expect(await auditAccessibility(page)).toEqual([]);
        });
      }

      test("never scrolls horizontally at the narrow widths", async ({
        page,
        verifyPage,
      }) => {
        await verifyPage.open(page, roundId);
        await settled(page);
        await expectNoOverflow(page);
        await openEveryCheck(page);
        await expectNoOverflow(page);
      });

      test("shows every panel in print", async ({ page, verifyPage }) => {
        await verifyPage.open(page, roundId);
        await settled(page);
        const panels = page.locator(".vp-panel");
        const count = await panels.count();
        expect(count).toBeGreaterThan(0);
        await page.emulateMedia({ media: "print" });
        await expect(panels.filter({ visible: true })).toHaveCount(count);
      });
    });
  }
};

test.beforeAll(() => {
  if (!verifyPageBuilt()) throw new Error(VERIFY_PAGE_NOT_BUILT);
});

test.describe("the verify page's look (VT-22)", () => {
  lookOf(VERIFY_ROUND_ID, CONFIG_ROUNDS);

  test("a row's focus ring clears what follows it, open or closed", async ({
    page,
    fakeVerifyApi,
    verifyPage,
  }) => {
    fakeVerifyApi.answerEvery(VERIFY_ROUND_ID, {
      kind: "round",
      body: matchingRound(),
    });
    await verifyPage.open(page, VERIFY_ROUND_ID);
    await settled(page);
    const gaps = (): Promise<number[]> =>
      toggles(page).evaluateAll(buttons =>
        buttons.flatMap(button => {
          let next = button.parentElement?.nextElementSibling;
          while (next && next.getBoundingClientRect().height === 0) {
            next = next.nextElementSibling;
          }
          if (!next) return [];
          const top =
            next.getBoundingClientRect().top +
            Number(getComputedStyle(next).paddingTop.replace("px", ""));
          return [Math.round(top - button.getBoundingClientRect().bottom)];
        }),
      );
    // The ring is 3 px at a 2 px offset.
    const closed = await gaps();
    expect(closed.length).toBeGreaterThan(0);
    expect(Math.min(...closed)).toBeGreaterThanOrEqual(5);
    await openEveryCheck(page);
    const open = await gaps();
    expect(open.length).toBeGreaterThan(closed.length);
    expect(Math.min(...open)).toBeGreaterThanOrEqual(5);
  });

  test("prints with the light tokens under a dark preference", async ({
    page,
    fakeVerifyApi,
    verifyPage,
  }) => {
    fakeVerifyApi.answerEvery(VERIFY_ROUND_ID, {
      kind: "round",
      body: matchingRound(),
    });
    await page.emulateMedia({ colorScheme: "dark" });
    await verifyPage.open(page, VERIFY_ROUND_ID);
    await settled(page);
    const body = page.locator("body");
    await expect(body).toHaveCSS("background-color", "rgb(16, 19, 24)");
    await page.emulateMedia({ colorScheme: "dark", media: "print" });
    await expect(body).toHaveCSS("background-color", "rgb(243, 245, 247)");
    await expect(body).toHaveCSS("color", "rgb(20, 24, 30)");
    await expect(page.locator(".vp-card").first()).toHaveCSS(
      "background-color",
      "rgb(255, 255, 255)",
    );
  });

  test("an opened check's values start in one column", async ({
    page,
    fakeVerifyApi,
    verifyPage,
  }) => {
    fakeVerifyApi.answerEvery(VERIFY_ROUND_ID, {
      kind: "round",
      body: tamperedRound(5),
    });
    await verifyPage.open(page, VERIFY_ROUND_ID);
    const panel = page.locator(".vp-panel:visible").first();
    await expect(panel).toBeVisible();
    const starts = await panel
      .locator("dd")
      .evaluateAll(values => values.map(v => v.getBoundingClientRect().x));
    expect(starts.length).toBeGreaterThan(4);
    expect(new Set(starts).size).toBe(1);
  });

  test("a check opens and closes by keyboard, with its ring and the focus kept", async ({
    page,
    fakeVerifyApi,
    verifyPage,
  }) => {
    fakeVerifyApi.answerEvery(VERIFY_ROUND_ID, {
      kind: "round",
      body: matchingRound(),
    });
    await verifyPage.open(page, VERIFY_ROUND_ID);
    const row = toggles(page).first();
    await expect(row).toHaveAttribute("aria-expanded", "false");
    const panel = page.locator(
      `#${String(await row.getAttribute("aria-controls"))}`,
    );
    await expect(panel).toBeHidden();
    // Past the header's link to the kit's source (V-27) and the Copy control.
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(row).toBeFocused();
    await expect(row).toHaveCSS("outline-style", "solid");
    await expect(row).toHaveCSS("outline-width", "3px");
    await page.keyboard.press("Enter");
    await expect(panel).toBeVisible();
    await expect(row).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Space");
    await expect(panel).toBeHidden();
    await expect(row).toBeFocused();
  });
});

test.describe("the verify page's look, book rounds (VT-22)", () => {
  test.use({ verifyRounds: "book" });
  lookOf(BOOK_ROUND_ID, BOOK_ROUNDS);
});
