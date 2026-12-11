// T-55 (W-74, W-31): a free-bet round in the Wrapper's release bundle against
// the fake Play API's player-seed engine. The "Free bet" switch shows with the
// grant the fake serves; turning it on fixes the bet to the grant's stake; the
// bet carries `grantId` and the stake (the fake refuses any other bet); the win
// reads "You won" and the loss "You lost" (W-31: a free bet is worded from its
// credit); the grants are read again after each round, so the count follows; and
// a grant that went stale shows "This free bet can no longer be used." and the
// switch goes.

import { auditAccessibility } from "./harness/accessibility.ts";
import { grantFor, playFree } from "./harness/free-bet-play.ts";
import { expect, test } from "./harness/player-seed-play.ts";
import {
  alertPanel,
  launch,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

test.describe("T-55: a free bet", () => {
  test("is offered, fixes the bet, starts with the grant, and a win reads 'You won'; the count follows", async ({
    page,
    fakePlayApi,
    engine,
    round,
  }) => {
    const grant = grantFor(round, "0d", 2);
    await playFree(page, fakePlayApi, engine, round, [
      [grant],
      [{ ...grant, usesRemaining: 1 }],
    ]);
    await expect(statusHeading(page)).toHaveText(TEXT.won);
    // The grants were read again after the round: the count follows.
    await expect(page.getByRole("switch", { name: /^Free bet/u })).toHaveText(
      "Free bet · 1 left",
    );
    expect(servedFor(fakePlayApi, "listGrants")).toHaveLength(2);
    expect(await auditAccessibility(page)).toEqual([]);
  });

  test("a loss reads 'You lost', and the last use's grant leaves the bar", async ({
    page,
    fakePlayApi,
    engine,
    round,
  }) => {
    engine.loseTheRound();
    const oneLeft = { ...grantFor(round, "0d", 2), usesRemaining: 1 };
    await playFree(page, fakePlayApi, engine, round, [[oneLeft], []]);
    await expect(statusHeading(page)).toHaveText(TEXT.lost);
    await expect(page.getByRole("switch", { name: /^Free bet/u })).toHaveCount(
      0,
    );
    await expect(page.getByRole("spinbutton", { name: "Bet" })).toBeVisible();
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(1);
    expect(await auditAccessibility(page)).toEqual([]);
  });

  test("a grant gone stale is refused, says so, is read again, and the switch goes", async ({
    page,
    fakePlayApi,
    round,
  }) => {
    const grant = grantFor(round, "0d", 2);
    fakePlayApi.answer(
      "listGrants",
      { kind: "grants", grants: [grant] },
      { kind: "grants", grants: [] },
    );
    await launch(page, fakePlayApi);
    const free = page.getByRole("switch", { name: /^Free bet/u });
    await free.click();
    // Another tab used the last use meanwhile.
    fakePlayApi.staleGrant(grant.grantId);
    await page.getByRole("button", { name: TEXT.placeBet }).click();
    await expect(alertPanel(page)).toContainText(
      "This free bet can no longer be used.",
    );
    await expect(page.getByRole("switch", { name: /^Free bet/u })).toHaveCount(
      0,
    );
    expect(servedFor(fakePlayApi, "listGrants")).toHaveLength(2);
    // Nothing started, and the player can bet from the balance.
    await expect(page.getByRole("spinbutton", { name: "Bet" })).toBeVisible();
    expect(await auditAccessibility(page)).toEqual([]);
  });

  test("shows no switch when the player has no grant", async ({
    page,
    fakePlayApi,
  }) => {
    await launch(page, fakePlayApi);
    await expect(
      page.getByRole("button", { name: TEXT.placeBet }),
    ).toBeVisible();
    await expect(page.getByRole("switch", { name: /^Free bet/u })).toHaveCount(
      0,
    );
    expect(servedFor(fakePlayApi, "listGrants")).toHaveLength(1);
  });
});
