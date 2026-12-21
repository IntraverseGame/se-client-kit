// T-30's browser row and T-34 (W-59, W-39, W-57; decided by the human,
// 2026-11-13): a result shows its payout and the round receipt, which shows the
// check state rather than a round id. In boxes of
// 320, 400, 900, and 1280 CSS pixels the result's status slot fits, with no
// overflow; from 40rem the receipt, at the ledger pill's end, sits on the
// status's row, and under 40rem the status pill is the row right under the
// ledger pill (W-57's pills, decided by the human, 2026-12-18). Its popover (in the
// top layer) holds the full round id and the verify link with
// `rel="noopener noreferrer"` and the round's URL; Escape closes it and gives
// the focus back to the chip. Every browser project.

import type { Frame } from "@playwright/test";

import { embedWrapper, serveListing } from "./harness/operator-page.ts";
import { expect, seededConfig, test } from "./harness/player-seed-play.ts";
import { checkMove } from "./harness/player-seed-ui.ts";
import { advanceUntil } from "./harness/round-play.ts";
import { openReceipt, TEXT, WRAPPER_PAGE } from "./harness/wrapper-page.ts";

/**
 * The box widths, and how far under the receipt's centre the status heading's
 * centre sits, in CSS pixels: on its row from 40rem; under 40rem a row lower
 * (the ledger pill, 3.5rem, and the bar's 0.5rem gap, to the 2.75rem status
 * row's centre).
 */
const WIDTHS = [
  { width: 320, below: 58 },
  { width: 400, below: 58 },
  { width: 900, below: 0 },
  { width: 1280, below: 0 },
] as const;

type Row = {
  readonly fits: boolean;
  /** The vertical centres of the status heading and the receipt. */
  readonly centres: readonly number[];
};

/** The result's status slot, read inside the Wrapper's frame. */
const rowOf = (): Row => {
  const slot = document.querySelector(".se-status-slot");
  // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in the page: `frame.evaluate` serializes only `rowOf`
  const centre = (selector: string): number => {
    const box = document.querySelector(selector)?.getBoundingClientRect();
    return box === undefined ? -1 : Math.round(box.top + box.height / 2);
  };
  return {
    fits:
      slot !== null &&
      slot.scrollHeight <= slot.clientHeight &&
      slot.scrollWidth <= slot.clientWidth,
    centres: [centre(".se-status h1"), centre(".se-receipt")],
  };
};

const heading = (frame: Frame): ReturnType<Frame["locator"]> =>
  frame.locator(".se-status h1");

test.beforeEach(async ({ context, playApiBaseUrl, round, engine: _engine }) => {
  await serveListing(context, seededConfig(playApiBaseUrl, round));
});

for (const { width, below } of WIDTHS) {
  test(`a win at ${String(width)} CSS pixels fits, its receipt in its place and one click from the verify link`, async ({
    page,
    fakePlayApi,
    engine,
    round,
  }) => {
    const frame = await embedWrapper(
      page,
      fakePlayApi.launchUrl(WRAPPER_PAGE),
      { box: { width, height: 900 } },
    );
    await expect(heading(frame)).toHaveText(TEXT.idle);
    await frame.getByRole("button", { name: TEXT.placeBet }).click();
    const game = frame.locator("iframe:not([inert])");
    await advanceUntil(page, () => game.isVisible());
    checkMove(fakePlayApi, engine, round);
    await frame
      .frameLocator("iframe")
      .getByRole("button", { name: "Tails" })
      .click();
    await expect(heading(frame)).toHaveText(TEXT.won);
    const chip = frame.locator(".se-receipt");
    await expect(chip).not.toContainText(round.roundId.slice(-8));
    await expect(chip).toHaveAccessibleName(new RegExp(round.roundId, "u"));
    const row = await frame.evaluate(rowOf);
    expect(row.fits).toBe(true);
    const [headingCentre = 0, chipCentre = 0] = row.centres;
    expect(Math.abs(headingCentre - chipCentre - below)).toBeLessThanOrEqual(8);

    await openReceipt(frame);
    await expect(chip).toHaveAttribute("aria-expanded", "true");
    await expect(
      frame.locator(".se-receipt__id", { hasText: round.roundId }),
    ).toHaveText(round.roundId);
    const link = frame.getByRole("link", { name: TEXT.verify });
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
    await expect(link).toHaveAttribute(
      "href",
      // The round's page, with the evidence in the fragment (W-98).
      new RegExp(`/rounds/${round.roundId}#se\\.evidence\\.v1\\.[\\w-]+$`, "u"),
    );
    await page.keyboard.press("Escape");
    await expect(chip).toHaveAttribute("aria-expanded", "false");
    await expect(chip).toBeFocused();
  });
}
