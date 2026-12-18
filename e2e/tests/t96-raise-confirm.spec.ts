// T-96's browser row, the confirm of a raised stake (W-106), in the real
// Wrapper with the reference game granted the HUD, on the player-seed
// engine's book round (`book-on-config`), its Snapshots' ladder $25, $50, and
// $100 with $50 the default. The player arms $100 in the game's own selector
// and presses its Bet: the stake is above the baseline (the session's
// `bet.defaultBet`), so the Wrapper's confirm opens over the frame, named "Bet"
// and the stake's text, the frame inert and the focus on Cancel. Cancel,
// Escape, and 30 s with no answer on the page's clock each answer the game's
// start `cancelled`, and no bet is placed. A Cancel or Escape holds the raise
// (S5): the same start is answered `cancelled` with no dialog, and arming
// another stake does not end that; a start at or below the baseline, which
// goes ahead with no confirm, does (or 30 s). Confirm, which comes before the
// balance check (S4), ignores a press within 1 s of the last press inside it;
// after a pause it places the bet at $100. Every start that goes ahead is
// refused by the fake ("insufficient funds", so `failed`), keeping the frame
// live.

import type { Page } from "@playwright/test";

import { noGrant, silentConsumer } from "./harness/consumer-probe.ts";
import { answers, ofType, recordMessages, toGame } from "./harness/hud-play.ts";
import { expect, test } from "./harness/player-seed-play.ts";
import { freshBytes, seedCase } from "./harness/player-seed-round.ts";
import { amountOf } from "./harness/player-seed-snapshot.ts";
import { gameFrame } from "./harness/round-play.ts";
import { launch, servedFor } from "./harness/wrapper-page.ts";

type Amount = { readonly value: string; readonly formatted: string };

/** The ladder `money` sent: its lowest and its highest stake. */
const ladderOf = async (
  page: Page,
): Promise<{ readonly low: Amount; readonly high: Amount }> => {
  const [money] = ofType(await toGame(page), "money");
  const stakes = (money?.["stakes"] ?? []) as readonly Amount[];
  const [low] = stakes;
  const high = stakes.at(-1);
  if (low === undefined || high === undefined || low === high) {
    throw new Error("a ladder of one stake has nothing to raise to");
  }
  return { low, high };
};

/** The answers to the game's commands, in the order they came. */
const answered = async (page: Page): Promise<readonly string[]> =>
  Object.values(answers(await toGame(page)));

const FRESH = freshBytes(seedCase("book-on-config"));

// Each of the three bets draws a `fresh` (W-83).
test.use({
  seedCaseName: "book-on-config",
  freshDraws: { draws: [FRESH, FRESH, FRESH] },
});

test.describe("T-96: the confirm of a raised stake", () => {
  test.beforeEach(async ({ context, fakePlayApi, browser, browserName }) => {
    test.skip((await silentConsumer(browser)) === null, noGrant(browserName));
    await recordMessages(context);
    fakePlayApi.redeemGranting(true);
  });

  test("a raised stake asks first: Cancel and Escape cancel and hold it, a start at or below the baseline ends the hold, Confirm after a pause bets", async ({
    page,
    fakePlayApi,
    engine,
    round,
  }) => {
    engine.shapeSnapshots(document => {
      const bet = document["bet"] as Record<string, unknown>;
      bet["suggestedBets"] = ["25000000", "50000000", "100000000"].map(value =>
        amountOf(value, round.currency),
      );
      bet["defaultBet"] = amountOf("50000000", round.currency);
    });
    // Every start goes ahead to the Play API and is refused there, 422, so
    // the frame stays live and each answer is `failed`.
    fakePlayApi.answerEvery("startRound", {
      kind: "problem",
      vector: "problem-insufficient-funds",
    });
    await launch(page, fakePlayApi);
    await expect(page.locator("main[data-hud]")).toHaveCount(1);
    const { low, high } = await ladderOf(page);
    const game = gameFrame(page);
    const bet = game.getByRole("button", { name: "Bet", exact: true });
    const dialog = page.getByRole("dialog");
    const cancel = dialog.getByRole("button", { name: "Cancel" });
    const confirm = dialog.getByRole("button", { name: "Confirm" });
    /** The game arms `stake`, and the chip shows it. */
    const arm = async (stake: Amount): Promise<void> => {
      await game.getByLabel("Stake").selectOption(stake.value);
      await expect(page.locator(".se-stake-chip")).toContainText(
        stake.formatted,
      );
    };
    /** A start at the low stake, past the 500 ms gap: it goes ahead. */
    const lowStart = async (): Promise<void> => {
      await arm(low);
      await page.waitForTimeout(600);
      await bet.click();
    };
    const sent: string[] = [];
    const expectAnswers = async (...more: string[]): Promise<void> => {
      sent.push(...more);
      await expect.poll(() => answered(page)).toEqual(sent);
    };

    await arm(high);
    await bet.click();
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAccessibleName(`Bet ${high.formatted}`);
    await expect(cancel).toBeFocused();
    await expect(page.locator("iframe[inert]")).toHaveCount(1);
    await cancel.click();
    await expect(dialog).toBeHidden();
    await expectAnswers("ok", "cancelled");

    // The Cancel holds the raise (S5): the same start is cancelled with no
    // dialog, and arming another stake and the raised one again ends nothing.
    await bet.click();
    await expectAnswers("cancelled");
    await arm(low);
    await arm(high);
    await bet.click();
    await expectAnswers("ok", "ok", "cancelled");
    await expect(dialog).toBeHidden();
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(0);

    // A start at or below the baseline goes ahead, with no confirm, and ends
    // the hold: the raise asks again, and Escape cancels and holds it again.
    await lowStart();
    await expectAnswers("ok", "failed");
    await expect(dialog).toBeHidden();
    await arm(high);
    await page.waitForTimeout(600);
    await bet.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expectAnswers("ok", "cancelled");

    // Ended again; a press within 1 s of the confirm's opening counts for
    // nothing; after a pause Confirm places the bet, before the balance
    // check (S4).
    await lowStart();
    await expectAnswers("ok", "failed");
    await arm(high);
    await page.waitForTimeout(600);
    await bet.click();
    await confirm.click();
    await expect(dialog).toBeVisible();
    await page.waitForTimeout(1100);
    await confirm.click();
    await expect(dialog).toBeHidden();
    await expectAnswers("ok", "failed");
    expect(
      servedFor(fakePlayApi, "startRound").map(call => call.body),
    ).toMatchObject([
      { bet: { value: low.value } },
      { bet: { value: low.value } },
      { bet: { value: high.value } },
    ]);
  });

  test("a confirm left 30 s on the page's clock is cancelled", async ({
    page,
    fakePlayApi,
  }) => {
    await launch(page, fakePlayApi);
    await expect(page.locator("main[data-hud]")).toHaveCount(1);
    const { high } = await ladderOf(page);
    const game = gameFrame(page);
    await game.getByLabel("Stake").selectOption(high.value);
    await expect(page.locator(".se-stake-chip")).toContainText(high.formatted);
    await game.getByRole("button", { name: "Bet", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await page.clock.runFor(30_000);
    await expect(dialog).toBeHidden();
    await expect.poll(() => answered(page)).toEqual(["ok", "cancelled"]);
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(0);
  });
});
