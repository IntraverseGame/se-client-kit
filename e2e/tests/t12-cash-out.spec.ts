// T-12 (AC1, W-24, W-31): a cash-out, and a round won on its last row, in the
// Wrapper's release bundle against the fake Play API's player-seed engine, on a
// Cash or Crash `[3,3,4]` game's rows laid over the engine's Snapshots
// (player-seed-steps.ts).
//
// The cash-out: the round is `active` at step 0 with the game. The player picks
// row 1 tile 3 and the pick survives; the answer carries `cashOutValue`, so the
// control reads "Cash out" with the Snapshot's own amount (W-31, W-57). The
// cash-out control then signs and sends the action, and the round ends `won` with
// the Snapshot's payout as `formatted` (W-31), which agrees with the value the
// control showed, its round id, and the verify link, and no tile or cash-out is
// offered after the close.
//
// The last surviving move: three picks, each answered with the round's next
// Snapshot; the last answer is `won`, with the Snapshot's own payout, and nothing
// is signed or sent after it: no cash-out is offered or called. Both results
// pass the accessibility audit.

import type { Page } from "@playwright/test";

import { auditAccessibility } from "./harness/accessibility.ts";
import { expect, test } from "./harness/player-seed-play.ts";
import {
  FIRST_PICK,
  LAST_ROW_PICKS,
  stakeShare,
  stepsShape,
} from "./harness/player-seed-steps.ts";
import {
  actionCheck,
  seededDocument,
  toPlay,
} from "./harness/player-seed-ui.ts";
import { gameFrame } from "./harness/round-play.ts";
import { shownAmount } from "./harness/shown-amount.ts";
import {
  openReceipt,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

/** The reads that may follow the last pick: signing nothing. */
const READS: ReadonlySet<string | undefined> = new Set([
  "getSnapshot",
  "listGrants",
]);

/** No tile takes a pick and no cash-out is offered after the close. */
const expectClosed = async (page: Page): Promise<void> => {
  await expect(page.getByRole("button", { name: TEXT.cashOut })).toHaveCount(0);
  const tiles = gameFrame(page).getByRole("button", { name: /^Tile /u });
  for (const each of await tiles.all()) {
    // oxlint-disable-next-line no-await-in-loop -- each tile is read in turn
    await expect(each).toHaveAttribute("aria-disabled", "true");
  }
};

test.describe("T-12: a cash-out and a last-row win", () => {
  test("picks a tile that survives, cashes out, and shows the result with its payout, round id, and verify link", async ({
    page,
    fakePlayApi,
    engine,
    round,
  }) => {
    engine.shapeSnapshots(stepsShape(round, { picks: [] }));
    await toPlay(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.active);
    const version = engine.version();
    const quote = stakeShare(round, 1455);

    // The first row's third tile: the pick that survives.
    fakePlayApi.answer("continueRound", {
      kind: "snapshot-document",
      expect: actionCheck(round),
      document: seededDocument(round, "active", version + 1, document => {
        stepsShape(round, { picks: [FIRST_PICK], quote: 1455 })(
          document,
          "active",
        );
      }),
    });
    const row = gameFrame(page).getByRole("group", { name: "Row 1" });
    const tile = row.getByRole("button", { name: "Tile 3" });
    await expect(tile).toHaveAttribute("aria-disabled", "false");
    await tile.click();

    // The control shows the Snapshot's quote, never one computed.
    const cashOut = page.getByRole("button", { name: TEXT.cashOut });
    await expect(cashOut).toBeEnabled();
    await expect(cashOut).toHaveText(`${TEXT.cashOut} ${shownAmount(quote)}`);

    // The cash-out ends the round `won`, for the value the control showed.
    fakePlayApi.answer("cashOutRound", {
      kind: "snapshot-document",
      expect: actionCheck(round),
      document: seededDocument(round, "won", version + 2, document => {
        stepsShape(round, { picks: [FIRST_PICK], revealAll: true })(
          document,
          "won",
        );
        document["payout"] = quote;
      }),
    });
    await cashOut.click();

    await expect(statusHeading(page)).toHaveText(TEXT.won);
    await expect(page.locator(".se-status")).toContainText(
      `${TEXT.payout} +${shownAmount(quote)}`,
    );
    await openReceipt(page);
    await expect(page.getByText(round.roundId)).toBeVisible();
    await expect(page.getByRole("link", { name: TEXT.verify })).toHaveAttribute(
      "rel",
      "noopener noreferrer",
    );
    await expectClosed(page);
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(1);
    expect(servedFor(fakePlayApi, "continueRound")).toHaveLength(1);
    expect(servedFor(fakePlayApi, "cashOutRound")).toHaveLength(1);
    expect(await auditAccessibility(page)).toEqual([]);
  });

  test("picks a surviving tile on every row, ends won on the last with its payout, and signs nothing after it", async ({
    page,
    fakePlayApi,
    engine,
    round,
  }) => {
    engine.shapeSnapshots(stepsShape(round, { picks: [] }));
    await toPlay(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.active);
    const version = engine.version();
    const payout = stakeShare(round, 2909);

    // One pick per row, each answered with the round's next Snapshot; the last
    // row's pick survives and ends the round `won`.
    const picks = [
      { row: 0, tile: 0, stage: "active", pick: LAST_ROW_PICKS[0] },
      { row: 1, tile: 2, stage: "active", pick: LAST_ROW_PICKS[1] },
      { row: 2, tile: 1, stage: "won", pick: LAST_ROW_PICKS[2] },
    ] as const;
    for (const { row, tile, stage } of picks) {
      fakePlayApi.answer("continueRound", {
        kind: "snapshot-document",
        expect: actionCheck(round),
        document: seededDocument(round, stage, version + row + 1, document => {
          stepsShape(round, { picks: LAST_ROW_PICKS.slice(0, row + 1) })(
            document,
            stage,
          );
          if (stage === "won") document["payout"] = payout;
        }),
      });
      const button = gameFrame(page)
        .getByRole("group", { name: `Row ${String(row + 1)}` })
        .getByRole("button", { name: `Tile ${String(tile + 1)}` });
      // oxlint-disable-next-line no-await-in-loop -- each pick waits for the one before it
      await expect(button).toHaveAttribute("aria-disabled", "false");
      // oxlint-disable-next-line no-await-in-loop -- each pick waits for the one before it
      await button.click();
      // oxlint-disable-next-line no-await-in-loop -- each pick waits for the one before it
      await expect
        .poll(() => servedFor(fakePlayApi, "continueRound").length)
        .toBe(row + 1);
    }

    await expect(statusHeading(page)).toHaveText(TEXT.won);
    // The payout is the Snapshot's own, never one computed from a multiplier.
    await expect(page.locator(".se-status")).toContainText(
      `${TEXT.payout} +${shownAmount(payout)}`,
    );
    await openReceipt(page);
    await expect(page.getByText(round.roundId)).toBeVisible();
    await expect(page.getByRole("link", { name: TEXT.verify })).toHaveAttribute(
      "rel",
      "noopener noreferrer",
    );
    await expectClosed(page);
    // Nothing is signed after the last pick: three picks, no cash-out, and only
    // reads after the third pick was served.
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(1);
    expect(servedFor(fakePlayApi, "continueRound")).toHaveLength(3);
    expect(servedFor(fakePlayApi, "cashOutRound")).toHaveLength(0);
    const lastPick = fakePlayApi.served.findLastIndex(
      entry => entry.operationId === "continueRound",
    );
    const after = fakePlayApi.served.slice(lastPick + 1);
    // Reads only: the Snapshot, and the grants after the round (W-74).
    expect(after.filter(entry => !READS.has(entry.operationId))).toEqual([]);
    // The grants are read once after a round ends, never polled.
    expect(
      after.filter(entry => entry.operationId === "listGrants").length,
    ).toBeLessThanOrEqual(1);
    expect(await auditAccessibility(page)).toEqual([]);
  });
});
