// T-14a (AC5, W-46, W-47): a status change is announced through the polite
// live region and an error through `role="alert"`; focus moves to the error
// heading after the player's own action, never after a poll (except the one
// poll that brings the result of the book round the player just started,
// W-55, covered by the Wrapper's component tests); the result
// carries text and an icon with a text alternative; `prefers-reduced-motion`
// keeps the progress icon turning, since its motion shows the work goes on
// (W-47); and the UI works at 200 % zoom.

import { expect, test } from "./harness/fixtures.ts";
import { test as seeded } from "./harness/player-seed-play.ts";
import { seededDocument, toPlay } from "./harness/player-seed-ui.ts";
import { advanceUntil, callTails, shows } from "./harness/round-play.ts";
import {
  alertPanel,
  launch,
  launchAndStart,
  liveRegion,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

test.describe("T-14a: live regions and visual rules", () => {
  test("an error after the player's start is an alert, and takes the focus", async ({
    page,
    fakePlayApi,
  }) => {
    fakePlayApi.answerEvery("getSnapshot", {
      kind: "snapshot",
      vector: "coinflip-idle",
    });
    fakePlayApi.answer("startRound", {
      kind: "problem",
      vector: "problem-insufficient-funds",
    });
    await launchAndStart(page, fakePlayApi);
    await expect(alertPanel(page)).toContainText("Balance too low");
    await expect(page.locator("#se-alert-heading")).toBeFocused();
  });

  test("works at 200 % zoom: no horizontal scroll, the start reachable", async ({
    page,
    fakePlayApi,
  }) => {
    // 200 % zoom of a 1280 by 720 window is a 640 by 360 CSS-pixel viewport.
    await page.setViewportSize({ width: 640, height: 360 });
    fakePlayApi.answerEvery("getSnapshot", {
      kind: "snapshot",
      vector: "coinflip-idle",
    });
    await launch(page, fakePlayApi);
    const start = page.getByRole("button", { name: TEXT.placeBet });
    await start.scrollIntoViewIfNeeded();
    await expect(start).toBeInViewport();
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
      ),
    ).toBe(true);
  });
});

seeded.describe(
  "T-14a: live regions of a round, on the player-seed engine",
  () => {
    seeded(
      "a status change is announced politely",
      async ({ page, fakePlayApi, engine }) => {
        // No receipt comes: the start is resent to the deadline, and the read after
        // it shows the round not over, so the page shows "Round over" and claims no
        // refund (RFC-011 decision 21).
        engine.noReceipt();
        await launchAndStart(page, fakePlayApi);
        await advanceUntil(page, shows(liveRegion(page), TEXT.settled));
        await expect(liveRegion(page)).toHaveText(TEXT.settled);
      },
    );

    seeded(
      "a result a poll brings does not move the focus, and has text and an icon",
      async ({ page, fakePlayApi, engine, round }) => {
        await toPlay(page, fakePlayApi);
        // The move is answered `resolving`; the read after it is the result.
        const version = engine.version();
        fakePlayApi.answer("continueRound", {
          kind: "snapshot-document",
          document: seededDocument(round, "resolving", version + 1),
        });
        await callTails(page);
        await advanceUntil(page, shows(statusHeading(page), TEXT.resolving));
        await page.evaluate(() => {
          (document.activeElement as HTMLElement | null)?.blur();
        });
        // The result is served only now: scripted before the move, a poll that
        // the clock fires before the move's answer lands reads it first, and
        // the later `resolving` is dropped for its lower version (W-29).
        fakePlayApi.answerEvery("getSnapshot", {
          kind: "snapshot-document",
          document: seededDocument(round, "lost", version + 2),
        });
        await advanceUntil(page, shows(statusHeading(page), TEXT.lost));
        await expect(statusHeading(page)).not.toBeFocused();
        await expect(
          statusHeading(page).getByRole("img", { name: "Loss" }),
        ).toHaveCount(1);
      },
    );

    seeded(
      "prefers-reduced-motion keeps the progress icon turning (W-47)",
      async ({ page, fakePlayApi, engine, round }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await toPlay(page, fakePlayApi);
        fakePlayApi.answer("continueRound", {
          kind: "snapshot-document",
          document: seededDocument(round, "resolving", engine.version() + 1),
        });
        await callTails(page);
        await expect(statusHeading(page)).toHaveText(TEXT.resolving);
        const icon = page.locator(".se-status .se-icon--progress");
        await expect(icon).toHaveCount(1);
        // Polled: the section is rebuilt as the first read arrives.
        await expect
          .poll(() =>
            icon.evaluate(element => getComputedStyle(element).animationName),
          )
          .toBe("se-spin");
      },
    );
  },
);
