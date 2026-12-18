// T-11 (AC1, W-23, W-31, W-39, W-40): a loss, as T-10's win: the round passes
// its check, the move is signed, and the result is a loss with its round id and
// verify link, the next bet beside it, and passes the accessibility audit.
// Starting the next round from that result sends a second `startRound` with the
// chosen bet; refused with a typed error, the loss's round id and verify link
// stay (W-40).

import { auditAccessibility } from "./harness/accessibility.ts";
import { expect, test } from "./harness/player-seed-play.ts";
import { amountOf } from "./harness/player-seed-snapshot.ts";
import { checkMove, toPlay } from "./harness/player-seed-ui.ts";
import { callTails } from "./harness/round-play.ts";
import { shownAmount } from "./harness/shown-amount.ts";
import {
  alertPanel,
  openReceipt,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

/** The `bet` of a served `startRound` body. */
const betOf = (body: unknown): unknown =>
  typeof body === "object" && body !== null && "bet" in body
    ? body.bet
    : undefined;

test.describe("T-11: a loss", () => {
  test("is played and shows the loss with its round id and verify link", async ({
    page,
    fakePlayApi,
    engine,
    round,
  }) => {
    engine.loseTheRound();
    await toPlay(page, fakePlayApi);
    checkMove(fakePlayApi, engine, round);
    await callTails(page);
    await expect(statusHeading(page)).toHaveText(TEXT.lost);
    await expect(
      statusHeading(page).getByRole("img", { name: "Loss" }),
    ).toHaveCount(1);
    await openReceipt(page);
    await expect(page.getByText(round.roundId)).toBeVisible();
    await expect(page.getByRole("link", { name: TEXT.verify })).toBeVisible();
    // The next bet is offered beside the result (W-31, W-40).
    await expect(
      page.getByRole("button", { name: TEXT.playAgain }),
    ).toBeVisible();
    expect(servedFor(fakePlayApi, "continueRound")).toHaveLength(1);
    expect(await auditAccessibility(page)).toEqual([]);
  });

  test("starts the next round from the loss with the chosen bet; a refused start keeps the round id and verify link", async ({
    page,
    fakePlayApi,
    engine,
    round,
  }) => {
    engine.loseTheRound();
    await toPlay(page, fakePlayApi);
    await callTails(page);
    await expect(statusHeading(page)).toHaveText(TEXT.lost);
    fakePlayApi.answer("startRound", {
      kind: "problem",
      vector: "problem-insufficient-funds",
    });
    // The Snapshot's own suggested bets: the stake, then twice the stake, on
    // the stepper in ascending order (RFC-005).
    const raised = amountOf(
      (BigInt(round.stake) * 2n).toString(),
      round.currency,
    );
    await page.getByRole("button", { name: TEXT.raiseBet }).click();
    await expect(page.getByRole("spinbutton", { name: "Bet" })).toHaveAttribute(
      "aria-valuetext",
      shownAmount(raised),
    );
    await page.getByRole("button", { name: TEXT.playAgain }).click();
    await expect(alertPanel(page)).toContainText(
      "Add funds or lower your bet.",
    );
    const starts = servedFor(fakePlayApi, "startRound");
    expect(starts).toHaveLength(2);
    expect(betOf(starts[1]?.body)).toMatchObject({
      value: raised["value"],
      unit: round.currency,
    });
    await openReceipt(page);
    await expect(page.getByText(round.roundId)).toBeVisible();
    await expect(page.getByRole("link", { name: TEXT.verify })).toBeVisible();
    expect(await auditAccessibility(page)).toEqual([]);
  });
});
