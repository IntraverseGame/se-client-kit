// T-61, the player's seed (RFC-008, W-77) in the Wrapper's release bundle: the
// player sets a seed in the menu's "My seed" (64 hex digits, `0x` optional, any
// case, surrounding spaces), the round's one signed start binds exactly it
// (the body the fake Play API received), the details say "yours", and the
// field reads empty after, the next start's seed generated again. A refused
// value is marked invalid and changes nothing (signed-start-play.ts).

import { auditAccessibility } from "./harness/accessibility.ts";
import { advanceUntil, shows } from "./harness/round-play.ts";
import { expect, test } from "./harness/signed-start-play.ts";
import { START_ROUND, VECTOR_START } from "./harness/signed-start-round.ts";
import {
  launch,
  openReceipt,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

const SEED = {
  label: "My seed",
  set: "Set seed",
  on: "Seed set.",
  off: "No seed set: one is generated.",
  invalid: "Enter 64 hex digits, with or without 0x.",
} as const;

const RESULT = "Part of your bet returned";

/** The vector's seed as a player may type it: no `0x`, upper case, spaced. */
const TYPED = `  ${VECTOR_START.clientSeed.slice(2).toUpperCase()} `;

test.describe("T-61: the player's seed", () => {
  test("binds exactly the seed set in the menu, once, and the field reads empty after", async ({
    page,
    fakePlayApi,
    startEngine,
  }) => {
    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    await page.getByRole("button", { name: TEXT.menu }).click();
    // Not `getByLabel`: in Firefox it reads `ariaLabelledByElements` in
    // Playwright's isolated world, and axe's later read of it in the page
    // crashes the page (testing-and-ci.md, the accessibility audit).
    const field = page.getByRole("textbox", { name: SEED.label });
    await expect(
      page.getByRole("status").filter({ hasText: SEED.off }),
    ).toBeVisible();

    // A refused value is marked and changes nothing.
    await field.fill("not a seed");
    await page.getByRole("button", { name: SEED.set }).click();
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText(SEED.invalid)).toBeVisible();

    // Enter submits the field's form; the field shows the shell's form.
    await field.fill(TYPED);
    await field.press("Enter");
    await expect(page.getByText(SEED.on)).toBeVisible();
    await expect(field).toHaveValue(VECTOR_START.clientSeed);
    await expect(field).not.toHaveAttribute("aria-invalid", "true");
    expect(await auditAccessibility(page)).toEqual([]);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: TEXT.placeBet }).click();
    await advanceUntil(page, shows(statusHeading(page), RESULT));
    const [start, ...more] = servedFor(fakePlayApi, "submitStart");
    expect(more).toEqual([]);
    const signed = start?.body as
      | { readonly playerStart: { readonly clientSeed: string } }
      | undefined;
    expect(signed?.playerStart.clientSeed).toBe(VECTOR_START.clientSeed);
    expect(startEngine.drawSeed()).toBe(START_ROUND.seed);
    await openReceipt(page);
    await expect(
      page.getByText(`Client seed: ${VECTOR_START.clientSeed} (yours)`),
    ).toBeVisible();

    // The start used the seed up: the field reads empty again.
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: TEXT.menu }).click();
    await expect(page.getByRole("textbox", { name: SEED.label })).toHaveValue(
      "",
    );
    await expect(page.getByText(SEED.off)).toBeVisible();
  });
});
