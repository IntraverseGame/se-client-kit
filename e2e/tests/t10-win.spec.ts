// T-10 (AC1, W-22, W-31, W-39, W-84 to W-88): a win, in the Wrapper's release
// bundle against the fake Play API's player-seed engine: the bet carries the
// session's key, the commitment passes its check and the round is shown ready
// with the game, the player's move is signed (the id, the typed data, a
// 65-byte signature, an idempotency key), and the result shows the Snapshot's
// payout as `formatted` (W-31), the round id, and the verify link. The result
// passes the accessibility audit.

import { auditAccessibility } from "./harness/accessibility.ts";
import { expect, test } from "./harness/player-seed-play.ts";
import { amountOf } from "./harness/player-seed-snapshot.ts";
import { checkMove, startCalls, toPlay } from "./harness/player-seed-ui.ts";
import { callTails } from "./harness/round-play.ts";
import { shownAmount } from "./harness/shown-amount.ts";
import {
  openReceipt,
  resultPayout,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

test.describe("T-10: a win", () => {
  test("starts, is checked, is played, and shows the result with its round id and verify link", async ({
    page,
    fakePlayApi,
    engine,
    round,
  }) => {
    await toPlay(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.active);
    expect(engine.bets()).toHaveLength(1);
    expect(startCalls(fakePlayApi)).toHaveLength(1);
    checkMove(fakePlayApi, engine, round);
    await callTails(page);
    await expect(statusHeading(page)).toHaveText(TEXT.won);
    // The payout is the Snapshot's own `formatted`, never one computed.
    const payout = amountOf(
      (BigInt(round.stake) * 2n).toString(),
      round.currency,
    );
    await expect(resultPayout(page)).toHaveText(
      `${TEXT.win} +${shownAmount(payout)}`,
    );
    await openReceipt(page);
    await expect(page.getByText(round.roundId)).toBeVisible();
    await expect(page.getByRole("link", { name: TEXT.verify })).toHaveAttribute(
      "rel",
      "noopener noreferrer",
    );
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(1);
    expect(servedFor(fakePlayApi, "continueRound")).toHaveLength(1);
    expect(await auditAccessibility(page)).toEqual([]);
  });
});
