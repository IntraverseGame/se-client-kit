// T-55 (W-74, W-31): a free-bet round in the Wrapper's release bundle against
// the fake Play API. The "Free bet" switch shows with the grant the fake serves;
// turning it on fixes the bet to the grant's stake; the start carries `grantId`
// and the stake (the fake refuses any other bet); the win reads "You won" and
// the loss "You lost" (W-31: a free bet is worded from its credit); the grants
// are read again after each round, so the count follows; and a grant that went
// stale shows "This free bet can no longer be used." and the switch goes.

import type { Locator, Page } from "@playwright/test";

import { auditAccessibility } from "./harness/accessibility.ts";
import type { FakePlayApi } from "./harness/fake-play-types.ts";
import type { PlayGrant } from "./harness/fake-play-wire.ts";
import { freeStartCheck, grantOf, STAKE } from "./harness/free-bet-grants.ts";
import {
  advanceUntil,
  callTails,
  expect,
  snapshotAnswer,
  test,
} from "./harness/round-play.ts";
import { pickCheck, ROUND_VECTOR } from "./harness/round-vector.ts";
import {
  alertPanel,
  isPlayable,
  launch,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

const GRANT = grantOf("0d", 2);
const ONE_LEFT = { ...GRANT, usesRemaining: 1 };

/** Offers `grants` in turn, starts the free bet, and plays tails to `vector`. */
const playFree = async (
  page: Page,
  fake: FakePlayApi,
  grants: readonly (readonly PlayGrant[])[],
  vector: string,
): Promise<Locator> => {
  fake.answer(
    "listGrants",
    ...grants.map(list => ({ kind: "grants" as const, grants: list })),
  );
  fake.answer("getSnapshot", snapshotAnswer("coinflip-idle"));
  fake.answerEvery("getSnapshot", snapshotAnswer(ROUND_VECTOR));
  fake.answerEvery("startRound", {
    kind: "snapshot",
    vector: "coinflip-starting",
    expect: freeStartCheck(GRANT),
  });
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
  await expect(page.locator(".se-bet--free")).toContainText(STAKE.formatted);
  // A keyboard control: Space turns it off and on again.
  await free.focus();
  await page.keyboard.press("Space");
  await expect(free).toHaveAttribute("aria-checked", "false");
  await page.keyboard.press("Space");
  await expect(free).toHaveAttribute("aria-checked", "true");

  await page.getByRole("button", { name: TEXT.placeBet }).click();
  await advanceUntil(page, () => isPlayable(page));
  const [start] = servedFor(fake, "startRound");
  expect(start?.body).toMatchObject({
    grantId: GRANT.grantId,
    bet: { value: STAKE.value, unit: STAKE.unit },
  });
  fake.answer("continueRound", { kind: "snapshot", vector, expect: pickCheck });
  await callTails(page);
  return free;
};

test.describe("T-55: a free bet", () => {
  test("is offered, fixes the bet, starts with the grant, and a win reads 'You won'; the count follows", async ({
    page,
    fakePlayApi,
  }) => {
    await playFree(
      page,
      fakePlayApi,
      [[GRANT], [ONE_LEFT]],
      "coinflip-won-payout",
    );
    await expect(statusHeading(page)).toHaveText(TEXT.won);
    // The grants were read again after the round: the count follows.
    await expect(page.getByRole("switch")).toHaveText("Free bet · 1 left");
    expect(servedFor(fakePlayApi, "listGrants")).toHaveLength(2);
    expect(await auditAccessibility(page)).toEqual([]);
  });

  test("a loss reads 'You lost', and the last use's grant leaves the bar", async ({
    page,
    fakePlayApi,
  }) => {
    await playFree(page, fakePlayApi, [[ONE_LEFT], []], "coinflip-lost");
    await expect(statusHeading(page)).toHaveText(TEXT.lost);
    await expect(page.getByRole("switch")).toHaveCount(0);
    await expect(page.getByRole("spinbutton", { name: "Bet" })).toBeVisible();
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(1);
    expect(await auditAccessibility(page)).toEqual([]);
  });

  test("a grant gone stale is refused, says so, is read again, and the switch goes", async ({
    page,
    fakePlayApi,
  }) => {
    fakePlayApi.answer(
      "listGrants",
      { kind: "grants", grants: [GRANT] },
      { kind: "grants", grants: [] },
    );
    fakePlayApi.answerEvery("getSnapshot", snapshotAnswer("coinflip-idle"));
    await launch(page, fakePlayApi);
    const free = page.getByRole("switch", { name: /^Free bet/u });
    await free.click();
    // Another tab used the last use meanwhile.
    fakePlayApi.staleGrant(GRANT.grantId);
    await page.getByRole("button", { name: TEXT.placeBet }).click();
    await expect(alertPanel(page)).toContainText(
      "This free bet can no longer be used.",
    );
    await expect(page.getByRole("switch")).toHaveCount(0);
    expect(servedFor(fakePlayApi, "listGrants")).toHaveLength(2);
    // Nothing started, and the player can bet from the balance.
    await expect(page.getByRole("spinbutton", { name: "Bet" })).toBeVisible();
    expect(await auditAccessibility(page)).toEqual([]);
  });

  test("shows no switch when the player has no grant", async ({
    page,
    fakePlayApi,
  }) => {
    fakePlayApi.answerEvery("getSnapshot", snapshotAnswer("coinflip-idle"));
    await launch(page, fakePlayApi);
    await expect(
      page.getByRole("button", { name: TEXT.placeBet }),
    ).toBeVisible();
    await expect(page.getByRole("switch")).toHaveCount(0);
    expect(servedFor(fakePlayApi, "listGrants")).toHaveLength(1);
  });
});
