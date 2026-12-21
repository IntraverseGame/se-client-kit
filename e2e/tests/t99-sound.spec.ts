// T-99's browser row (W-38, W-57, ADR-020): the reference game declares the
// `sound` capability, so the Wrapper's menu shows the Sound switch right after
// "This session"; the game is told it may sound at first (the first `sound`,
// right after its `hello`) and takes each press of the switch; the frame is
// given `allow="autoplay"`; the open menu passes the accessibility audit, off
// and on. Every browser project.

import type { Locator, Page } from "@playwright/test";

import { auditAccessibility } from "./harness/accessibility.ts";
import { serveListing } from "./harness/operator-page.ts";
import { expect, seededConfig, test } from "./harness/player-seed-play.ts";
import { gameFrame } from "./harness/round-play.ts";
import { launch, TEXT } from "./harness/wrapper-page.ts";

/** The game's page applied the Wrapper's `sound` value. */
const expectSound = async (page: Page, on: boolean): Promise<void> => {
  await expect(gameFrame(page).locator("html")).toHaveAttribute(
    "data-sound",
    String(on),
  );
};

/** The Wrapper's own page at idle, its menu open on the Sound switch. */
const openSound = async (
  page: Page,
  fakePlayApi: Parameters<typeof launch>[1],
): Promise<Locator> => {
  await launch(page, fakePlayApi);
  await expect(page.locator(".se-status h1")).toHaveText(TEXT.idle);
  // The menu holds the switch once the game's `hello` declared `sound`.
  await expectSound(page, true);
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  const sound = page.getByRole("switch", { name: "Sound", exact: true });
  await expect(sound).toBeVisible();
  return sound;
};

test.beforeEach(async ({ context, playApiBaseUrl, round, engine: _engine }) => {
  await serveListing(context, seededConfig(playApiBaseUrl, round));
});

test("the menu's Sound switch for a game that declared sound, and the game takes each press", async ({
  page,
  fakePlayApi,
}) => {
  const sound = await openSound(page, fakePlayApi);
  await expect(page.locator("iframe")).toHaveAttribute("allow", "autoplay");
  await expect(sound).toHaveAttribute("aria-checked", "true");
  // Right after "This session".
  await expect(page.locator(".se-session + .se-sound")).toHaveCount(1);

  await sound.click();
  await expect(sound).toHaveAttribute("aria-checked", "false");
  await expect(sound).toBeFocused();
  await expectSound(page, false);

  await sound.click();
  await expect(sound).toHaveAttribute("aria-checked", "true");
  await expectSound(page, true);
});

test("the open menu with the Sound switch, off and on, passes the accessibility audit as a 44 px target", async ({
  page,
  fakePlayApi,
}) => {
  const sound = await openSound(page, fakePlayApi);
  const box = await sound.boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  expect(await auditAccessibility(page)).toEqual([]);

  await sound.click();
  await expect(sound).toHaveAttribute("aria-checked", "false");
  expect(await auditAccessibility(page)).toEqual([]);
});
