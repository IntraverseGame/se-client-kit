// Playing a free-bet round (t55-free-bet.spec.ts): a grant of the round's stake,
// and the round from the switch to the move.

import type { Locator, Page } from "@playwright/test";

import type { PlayGrant } from "./fake-play-wire.ts";
import { grantOf } from "./free-bet-grants.ts";
import { expect } from "./player-seed-play.ts";
import { amountOf } from "./player-seed-snapshot.ts";
import { checkMove } from "./player-seed-ui.ts";
import { advanceUntil, callTails } from "./round-play.ts";
import { shownAmount } from "./shown-amount.ts";
import { isPlayable, launch, servedFor, TEXT } from "./wrapper-page.ts";

type Fake = Parameters<typeof checkMove>[0];
type Engine = Parameters<typeof checkMove>[1];
type SeedCase = Parameters<typeof checkMove>[2];

/** A grant of the round's stake, `uses` left of 3. */
export const grantFor = (
  round: SeedCase,
  suffix: string,
  uses: number,
): PlayGrant => ({
  ...grantOf(suffix, uses),
  stake: amountOf(round.stake, round.currency) as PlayGrant["stake"],
});

/** Offers `grants` in turn, starts the free bet, and plays tails to the end. */
export const playFree = async (
  page: Page,
  fake: Fake,
  engine: Engine,
  round: SeedCase,
  grants: readonly (readonly PlayGrant[])[],
): Promise<Locator> => {
  fake.answer(
    "listGrants",
    ...grants.map(list => ({ kind: "grants" as const, grants: list })),
  );
  await launch(page, fake);
  const free = page.getByRole("switch", { name: /^Free bet/u });
  await expect(free).toBeVisible();
  await expect(free).toHaveAttribute("aria-checked", "false");
  await free.click();
  await expect(free).toHaveText(
    `Free bet · ${String(grants[0]?.[0]?.usesRemaining)} left`,
  );
  // The stake replaces the stepper.
  await expect(page.getByRole("spinbutton", { name: "Bet" })).toHaveCount(0);
  await expect(page.locator(".se-bet--free")).toContainText(
    shownAmount(amountOf(round.stake, round.currency)),
  );
  // A keyboard control: Space turns it off and on again.
  await free.focus();
  await page.keyboard.press("Space");
  await expect(free).toHaveAttribute("aria-checked", "false");
  await page.keyboard.press("Space");
  await expect(free).toHaveAttribute("aria-checked", "true");

  await page.getByRole("button", { name: TEXT.placeBet }).click();
  await advanceUntil(page, () => isPlayable(page));
  const [bet] = servedFor(fake, "startRound");
  expect(bet?.body).toMatchObject({
    grantId: grants[0]?.[0]?.grantId,
    bet: { value: round.stake, unit: round.currency },
  });
  checkMove(fake, engine, round);
  await callTails(page);
  return free;
};
