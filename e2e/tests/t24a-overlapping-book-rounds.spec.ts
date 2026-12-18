// T-24a (W-100, RFC-011, ADR-018): overlapping book rounds, in the Wrapper's
// release bundle with the reference game, which declares `overlap`, against
// the fake Play API's player-seed engine on the `book-on-config` round. The
// first bet's round waits for its receipt (the engine answers its start 503
// for now); the bet control stays open beside it, so a second manual bet goes
// out at once, with no wait for the first. The engine's slots are full: it
// answers `ROUND_ACTIVE` with its oldest round, the page's own first one,
// embedded. That round replaces nothing: the page says its earlier bets are
// still being prepared, and the first round goes on to its result once the
// engine answers its start, with its own round id and verify link.
//
// What this cannot show end to end: two rounds of this page both accepted.
// The vectors hold one accepted receipt only and the harness signs nothing
// (player-seed-round.ts says why); two accepted rounds answered out of order,
// shown in bet order, are the shell's unit tests' (overlap-session.test.ts).

import { auditAccessibility } from "./harness/accessibility.ts";
import { ownProblem } from "./harness/fake-play-wire.ts";
import { expect, test as seeded } from "./harness/player-seed-play.ts";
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

/** How long before the vendored start deadline the page's clock starts. */
const LEAD_MS = 40_000;

// The first round waits longer than any other test's: the page's clock starts
// further ahead of the vendored deadline, so it never passes while it waits.
const test = seeded.extend({
  seedNow: async ({ round }, use) => {
    await use(round.startDeadline * 1000 - LEAD_MS);
  },
});

const ROUNDS_FULL =
  "Your earlier bets are still being prepared. Bet again once one is shown.";

test.describe("T-24a: overlapping book rounds", () => {
  test.use({ seedCaseName: "book-on-config" });

  test("a second bet goes out beside the first, and a full engine's ROUND_ACTIVE replaces nothing", async ({
    page,
    fakePlayApi,
    engine,
    round,
  }) => {
    engine.noReceipt();
    await launchAndStart(page, fakePlayApi);
    // The first round's start reached the engine, which has no receipt yet.
    await advanceUntil(page, () =>
      Promise.resolve(startCalls(fakePlayApi).length > 0),
    );

    // The bet control is open while the first round is prepared (W-100).
    const placeBet = page.getByRole("button", { name: TEXT.placeBet });
    await expect(placeBet).toHaveAttribute("aria-disabled", "false");

    // The engine's slots are full: it names its oldest round, this page's.
    fakePlayApi.answer("startRound", {
      kind: "problem-document",
      body: {
        ...ownProblem("ROUND_ACTIVE", 409),
        snapshot: seededDocument(round, "waiting", engine.version()),
      },
    });
    // Beside a round in flight a press within 80 ms of the last bet is
    // dropped (W-100): the page's clock moves by that, as `advanceUntil` does
    // not when the first bet was already sent.
    await page.clock.runFor(80);
    await placeBet.click();
    await expect
      .poll(() => servedFor(fakePlayApi, "startRound").length)
      .toBe(2);
    await expect(alertPanel(page)).toContainText(ROUNDS_FULL);
    // The engine's embedded round is not shown in its place.
    await expect(statusHeading(page)).not.toHaveText(TEXT.starting);

    // The engine answers the first round's start: it ends, with its receipt.
    engine.answerReceipts();
    await advanceUntil(page, shows(statusHeading(page), TEXT.won));
    await openReceipt(page);
    await expect(page.getByText(round.roundId)).toBeVisible();
    await expect(page.getByRole("link", { name: TEXT.verify })).toBeVisible();

    // A book round never moves, cashes out, or cancels (W-51).
    expect(servedFor(fakePlayApi, "continueRound")).toEqual([]);
    expect(servedFor(fakePlayApi, "cashOutRound")).toEqual([]);
    expect(servedFor(fakePlayApi, "cancelRound")).toEqual([]);
    expect(await auditAccessibility(page)).toEqual([]);
  });
});
