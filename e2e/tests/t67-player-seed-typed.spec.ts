// T-67, the player's typed seed (RFC-009, W-83) in the release bundle: the menu's
// "My seed" takes 1 to 64 bytes of text, mixed with the part made in the tab for
// the next bet only. The bet carries the hash the vendored `player-start/v2`
// vector gives for that text (player-seed-round.ts), the one start carries the
// text's bytes as `typed`, the evidence keeps them, and the field reads empty
// after, the next bet's seed made again. A text over 64 bytes is refused and
// changes nothing. The cases have no vendored receipt, so the start is read
// as it goes out.

import { auditAccessibility } from "./harness/accessibility.ts";
import { expect, test } from "./harness/player-seed-play.ts";
import { evidenceOf, startCalls } from "./harness/player-seed-ui.ts";
import { advanceUntil } from "./harness/round-play.ts";
import { launch, statusHeading, TEXT } from "./harness/wrapper-page.ts";

const SEED = {
  label: "My seed",
  set: "Set seed",
  on: "Your text is set for the next bet.",
  off: "No text set. A random seed will be used.",
  invalid:
    "Enter 1 to 64 bytes of text. Some characters use more than one byte.",
} as const;

for (const name of ["config-typed", "book-typed"] as const) {
  test.describe(`T-67: a typed seed, ${name}`, () => {
    test.use({ seedCaseName: name });

    test("is mixed in for the next bet only and sent as the start's `typed`", async ({
      page,
      fakePlayApi,
      engine,
      round,
    }) => {
      await launch(page, fakePlayApi);
      await expect(statusHeading(page)).toHaveText(TEXT.idle);
      await page.getByRole("button", { name: TEXT.menu }).click();
      // Not `getByLabel` (testing-and-ci.md, the accessibility audit).
      const field = page.getByRole("textbox", { name: SEED.label });
      await expect(
        page.getByRole("status").filter({ hasText: SEED.off }),
      ).toBeVisible();

      // More than 64 bytes is refused and changes nothing.
      await field.fill("x".repeat(65));
      await page.getByRole("button", { name: SEED.set }).click();
      await expect(field).toHaveAttribute("aria-invalid", "true");
      await expect(page.getByText(SEED.invalid)).toBeVisible();
      await expect(field).toBeFocused();

      await field.fill(round.typed);
      await field.press("Enter");
      await expect(page.getByText(SEED.on)).toBeVisible();
      await expect(field).not.toHaveAttribute("aria-invalid", "true");
      expect(await auditAccessibility(page)).toEqual([]);
      await page.keyboard.press("Escape");

      await page.getByRole("button", { name: TEXT.placeBet }).click();
      await advanceUntil(page, () =>
        Promise.resolve(startCalls(fakePlayApi).length > 0),
      );
      const [bet] = engine.bets();
      expect(bet).toMatchObject({ playerSeedHash: round.playerSeedHash });
      expect(startCalls(fakePlayApi)[0]?.body).toMatchObject({
        commitment: round.commitmentDigest,
        fresh: round.fresh,
        typed: round.typedHex,
      });
      expect(await evidenceOf(page, round.roundId)).toMatchObject({
        typed: round.typed,
        fresh: round.fresh,
      });

      // The bet used the text up: the field reads empty again.
      await page.getByRole("button", { name: TEXT.menu }).click();
      await expect(page.getByRole("textbox", { name: SEED.label })).toHaveValue(
        "",
      );
      await expect(page.getByText(SEED.off)).toBeVisible();
    });
  });
}
