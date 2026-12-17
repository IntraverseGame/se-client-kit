// The accessibility audit's own tests: it fails a page that breaks WCAG rules
// and passes one that does not, so a clean audit of a Wrapper state means
// something; an audit that cannot finish (the page's clock paused, which
// axe's own timers need) fails within its bound instead of hanging the run;
// and an audit of a page whose names come from `aria-labelledby` finishes
// before and after Playwright reads them (a crash in Firefox, which the
// harness works around). The Wrapper's own audit is in wrapper-smoke.spec.ts.

import { auditAccessibility } from "./harness/accessibility.ts";
import { expect, test } from "./harness/fixtures.ts";
import { PAGES_ORIGIN } from "./harness/origins.ts";

test.describe("the accessibility audit", () => {
  test("fails a page with WCAG violations, naming the rules", async ({
    page,
  }) => {
    await page.goto(`${PAGES_ORIGIN}/inaccessible.html`);
    const rules = (await auditAccessibility(page)).map(
      violation => violation.rule,
    );
    expect(rules).toEqual(expect.arrayContaining(["image-alt", "button-name"]));
  });

  test("passes a page with none", async ({ page }) => {
    await page.goto(`${PAGES_ORIGIN}/blank.html`);
    expect(await auditAccessibility(page)).toEqual([]);
  });

  test("fails within its bound when it cannot finish", async ({ page }) => {
    await page.clock.install();
    await page.goto(`${PAGES_ORIGIN}/blank.html`);
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(now + 1_000);
    await expect(auditAccessibility(page, { limitMs: 2_000 })).rejects.toThrow(
      "the accessibility audit did not finish in 2000 ms",
    );
  });

  test("audits only the part of the page it is limited to", async ({
    page,
  }) => {
    await page.goto(`${PAGES_ORIGIN}/inaccessible.html`);
    expect(await auditAccessibility(page, { include: "h1" })).toEqual([]);
  });

  // Firefox crashed the page when Playwright read an element's
  // `ariaLabelledByElements` in its isolated world and axe read it in the
  // page's, in either order (accessibility.ts). The reads below are the ones a
  // test makes: a role with a name, a snapshot, and the snapshot a retrying
  // `expect` takes of the page while its element is missing.
  test("audits a page after Playwright read the names taken from aria-labelledby", async ({
    page,
  }) => {
    await page.goto(`${PAGES_ORIGIN}/labelled.html`);
    await expect(page.getByRole("region", { name: "Your bets" })).toBeVisible();
    // A control that shows late: `expect` finds no element at first, takes a
    // snapshot of the page, and tries again (T-70's wait for the Turbo switch).
    await page.evaluate(() => {
      setTimeout(() => {
        const late = document.createElement("button");
        late.type = "button";
        late.textContent = "Late";
        document.querySelector("section")?.append(late);
      }, 400);
    });
    await expect(page.getByRole("button", { name: "Late" })).toBeVisible();
    expect(await auditAccessibility(page)).toEqual([]);
  });

  test("lets Playwright read the names taken from aria-labelledby after an audit", async ({
    page,
  }) => {
    await page.goto(`${PAGES_ORIGIN}/labelled.html`);
    expect(await auditAccessibility(page)).toEqual([]);
    await expect(page.getByRole("region", { name: "Your bets" })).toBeVisible();
    expect(await page.locator("main").ariaSnapshot()).toContain(
      'region "Your bets"',
    );
    expect(await auditAccessibility(page)).toEqual([]);
  });

  // A negative control: a button whose `aria-labelledby` names no element has
  // no name, and the audit still says so.
  test("still fails a button whose aria-labelledby names nothing", async ({
    page,
  }) => {
    await page.goto(`${PAGES_ORIGIN}/labelled-dangling.html`);
    const rules = (await auditAccessibility(page)).map(
      violation => violation.rule,
    );
    expect(rules).toContain("button-name");
  });
});
