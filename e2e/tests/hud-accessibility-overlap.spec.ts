// T-14b (specs/wrapper.md), with overlapping book rounds (W-100, RFC-011): the
// states the fake Play API can reach, each at the wide and the narrow width. A
// full engine's `ROUND_ACTIVE`, worded as the page's own earlier bets, and the
// earlier bet's released result and its receipt pass axe; every tab stop of
// the bar is a 24 px target with its ring; the receipt's verify link too; and
// the result is announced with its short round id. A round given up, one
// ended at its receipt, and every place of the depth taken need two rounds of
// the page held at once, which the harness's one-round engine cannot give
// (t24a-overlapping-book-rounds.spec.ts says why): the Wrapper's component
// tests hold them (overlap-bar.test.ts, overlap-read.test.ts).

import type { Page } from "@playwright/test";

import { auditAccessibility } from "./harness/accessibility.ts";
import { barStops, scrollsSideways } from "./harness/bar-targets.ts";
import { ownProblem } from "./harness/fake-play-wire.ts";
import { serveListing } from "./harness/operator-page.ts";
import { expect, seededConfig, test } from "./harness/player-seed-play.ts";
import { seededDocument, startCalls } from "./harness/player-seed-ui.ts";
import { advanceUntil, shows } from "./harness/round-play.ts";
import {
  alertPanel,
  launchAndStart,
  openReceipt,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

const WIDE = { width: 1280, height: 760 } as const;
const NARROW = { width: 320, height: 640 } as const;

/** The receipt's verify link. */
const VERIFY_LINK = ".se-popover__foot [data-focus-key='verify']";

/** The receipt's verify link: a 24 px target with a visible focus ring. */
const verifyLinkProblems = (page: Page): Promise<readonly string[]> =>
  page.evaluate(selector => {
    const link = document.querySelector<HTMLElement>(selector);
    if (link === null) return ["no verify link"];
    link.focus({ focusVisible: true } as FocusOptions);
    const box = link.getBoundingClientRect();
    const style = getComputedStyle(link);
    const ring =
      style.outlineStyle !== "none" &&
      Number(style.outlineWidth.replace("px", "")) >= 2;
    return [
      box.width < 24 || box.height < 24 ? "under 24 px" : "",
      ring ? "" : "no focus ring",
      document.activeElement === link ? "" : "not focused",
    ].filter(Boolean);
  }, VERIFY_LINK);

type Listening = { seSaid?: string[] };

/** Records every text the polite live region says from now on. */
const listenToLiveRegion = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const live = document.querySelector('[aria-live="polite"]');
    const into = globalThis as Listening;
    into.seSaid = [];
    if (live === null) return;
    new MutationObserver(() => {
      into.seSaid?.push(live.textContent ?? "");
    }).observe(live, { childList: true, characterData: true, subtree: true });
  });

/** What the polite live region said since `listenToLiveRegion`. */
const said = (page: Page): Promise<readonly string[]> =>
  page.evaluate(() => (globalThis as Listening).seSaid ?? []);

/** How long before the vendored start deadline an overlap test's clock starts. */
const OVERLAP_LEAD_MS = 40_000;

// The first round waits for its receipt: the page's clock starts far enough
// ahead of the vendored deadline that it never passes while it waits (T-24a).
const overlapTest = test.extend({
  seedNow: async ({ round }, use) => {
    await use(round.startDeadline * 1000 - OVERLAP_LEAD_MS);
  },
});

test.beforeEach(async ({ context, playApiBaseUrl, round, engine: _engine }) => {
  await serveListing(context, seededConfig(playApiBaseUrl, round));
});

overlapTest.describe("T-14b: overlapping book rounds (W-100)", () => {
  overlapTest.use({ seedCaseName: "book-on-config" });

  for (const size of [WIDE, NARROW]) {
    const at = `at ${String(size.width)} px`;

    overlapTest(
      `a full engine's ROUND_ACTIVE, then the earlier bet's released result and its receipt, pass axe, ${at}`,
      async ({ page, fakePlayApi, engine, round }) => {
        await page.setViewportSize(size);
        engine.noReceipt();
        await launchAndStart(page, fakePlayApi);
        await advanceUntil(page, () =>
          Promise.resolve(startCalls(fakePlayApi).length > 0),
        );
        // A second bet while the first is prepared: the engine's slots are full.
        fakePlayApi.answer("startRound", {
          kind: "problem-document",
          body: {
            ...ownProblem("ROUND_ACTIVE", 409),
            snapshot: seededDocument(round, "waiting", engine.version()),
          },
        });
        // The first start's call may still be in flight: its control is busy
        // and ignores a press (start-control.ts), so the second bet waits
        // for it to settle.
        const start = page.getByRole("button", { name: TEXT.placeBet });
        await expect(start).not.toHaveAttribute("aria-busy", "true");
        await start.click();
        await expect
          .poll(() => servedFor(fakePlayApi, "startRound").length)
          .toBe(2);
        await expect(alertPanel(page)).toContainText(
          "Your earlier bets are still being prepared.",
        );
        expect(await auditAccessibility(page)).toEqual([]);
        expect(await barStops(page)).toEqual([]);
        expect(await scrollsSideways(page)).toBe(false);

        // The first bet's result is released: announced with its short round
        // id, for its least time, before the bar shows its last state again.
        await listenToLiveRegion(page);
        engine.answerReceipts();
        await advanceUntil(page, shows(statusHeading(page), TEXT.won));
        await expect
          .poll(() => said(page))
          .toContain(
            `${TEXT.won}. Result of round …${round.roundId.slice(-8)}`,
          );
        expect(await auditAccessibility(page)).toEqual([]);
        expect(await barStops(page)).toEqual([]);
        // While the released result is still on the bar (no time passes
        // here), its receipt already offers the verify link (RFC-011
        // section H), with no read that shows the round over.
        await openReceipt(page);
        await expect(page.locator(VERIFY_LINK)).toBeVisible();
        expect(await auditAccessibility(page)).toEqual([]);
        expect(await verifyLinkProblems(page)).toEqual([]);

        // The menu's "Recent rounds" is an accordion (W-100): one closed row
        // when the menu opens, then open; both pass axe, and the summary is a
        // target with its ring.
        await page.getByRole("button", { name: TEXT.menu }).click();
        const recent = page.locator("details.se-recent");
        await expect(recent).toBeVisible();
        await expect(recent).not.toHaveAttribute("open", "");
        expect(await auditAccessibility(page)).toEqual([]);
        await recent.locator("summary").click();
        await expect(recent).toHaveAttribute("open", "");
        expect(await auditAccessibility(page)).toEqual([]);
        expect(await scrollsSideways(page)).toBe(false);
      },
    );
  }
});
