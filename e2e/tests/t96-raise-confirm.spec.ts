// T-96's browser row, the confirm of a raised stake (W-106), in the real
// Wrapper with the reference game granted the HUD, on the player-seed
// engine's book round (`book-on-config`), its Snapshots' ladder $25, $50, and
// $100 with $50 the default. The player arms $100 in the game's own selector
// and presses its Bet: the stake is above the baseline (the session's
// `bet.defaultBet`), so the Wrapper's confirm opens over the frame, named "Bet"
// and the stake's text, the frame inert and the focus on Cancel. Cancel,
// Escape, and 30 s with no answer on the page's clock each answer the game's
// start `cancelled`, and no bet is placed; after a Cancel the same start is
// answered `cancelled` with no dialog until the game arms another stake (S5).
// Confirm, which comes before the balance check (S4), ignores a press within 1 s
// of the last press inside it; after a pause it places the bet at $100 (the
// fake refuses it, "insufficient funds": the engine's round is $25). $25,
// below the baseline, then goes straight through, with no confirm, to the
// engine's round.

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

// Two bets each draw a `fresh` (W-83): the round's, for whichever is the round.
test.use({
  seedCaseName: "book-on-config",
  freshDraws: { draws: [FRESH, FRESH] },
});

test.describe("T-96: the confirm of a raised stake", () => {
  test.beforeEach(async ({ context, fakePlayApi, browser, browserName }) => {
    test.skip((await silentConsumer(browser)) === null, noGrant(browserName));
    await recordMessages(context);
    fakePlayApi.redeemGranting(true);
  });

  test("a raised stake asks first: Cancel and Escape cancel, Confirm after a pause bets, and the lower stake then goes straight through", async ({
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
    // The confirmed $100 is refused, 422; the $25 after it is the round.
    fakePlayApi.answer(
      "startRound",
      { kind: "problem", vector: "problem-insufficient-funds" },
      engine.startRound,
    );
    await launch(page, fakePlayApi);
    await expect(page.locator("main[data-hud]")).toHaveCount(1);
    const { low, high } = await ladderOf(page);
    const game = gameFrame(page);
    const bet = game.getByRole("button", { name: "Bet", exact: true });
    await game.getByLabel("Stake").selectOption(high.value);
    await expect(page.locator(".se-stake-chip")).toContainText(high.formatted);

    const dialog = page.getByRole("dialog");
    const cancel = dialog.getByRole("button", { name: "Cancel" });
    const confirm = dialog.getByRole("button", { name: "Confirm" });
    /** The game arms another stake, then `stake` again: the hold is lifted. */
    const rearm = async (stake: Amount): Promise<void> => {
      await game.getByLabel("Stake").selectOption(low.value);
      await game.getByLabel("Stake").selectOption(stake.value);
      await expect(page.locator(".se-stake-chip")).toContainText(
        stake.formatted,
      );
    };
    await bet.click();
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAccessibleName(`Bet ${high.formatted}`);
    await expect(cancel).toBeFocused();
    await expect(page.locator("iframe[inert]")).toHaveCount(1);
    await cancel.click();
    await expect(dialog).toBeHidden();
    await expect.poll(() => answered(page)).toEqual(["ok", "cancelled"]);

    // The Cancel holds that amount (S5): the same start is cancelled with no
    // dialog until the game arms another stake.
    await bet.click();
    await expect
      .poll(() => answered(page))
      .toEqual(["ok", "cancelled", "cancelled"]);
    await expect(dialog).toBeHidden();
    await rearm(high);
    await bet.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect
      .poll(() => answered(page))
      .toEqual(["ok", "cancelled", "cancelled", "ok", "ok", "cancelled"]);
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(0);

    // A press within 1 s of the confirm's opening counts for nothing; after a
    // pause Confirm places the bet, before the balance check (S4).
    await rearm(high);
    await bet.click();
    await confirm.click();
    await expect(dialog).toBeVisible();
    await page.waitForTimeout(1100);
    await confirm.click();
    await expect(dialog).toBeHidden();
    const confirmed = [
      "ok",
      "cancelled",
      "cancelled",
      "ok",
      "ok",
      "cancelled",
      "ok",
      "ok",
      "failed",
    ];
    await expect.poll(() => answered(page)).toEqual(confirmed);
    expect(servedFor(fakePlayApi, "startRound")[0]?.body).toMatchObject({
      bet: { value: high.value },
    });

    // Below the baseline: no confirm, and the round is played.
    await game.getByLabel("Stake").selectOption(low.value);
    await page.waitForTimeout(600);
    await bet.click();
    await expect.poll(() => answered(page)).toEqual([...confirmed, "ok", "ok"]);
    await expect(dialog).toBeHidden();
    expect(servedFor(fakePlayApi, "startRound")[1]?.body).toMatchObject({
      bet: { value: low.value },
    });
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
