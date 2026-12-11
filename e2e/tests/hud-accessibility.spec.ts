// T-14b (specs/wrapper.md): the HUD's accessibility, the part of `pnpm
// check:a11y` that T-14 and T-14a leave out. Every state of the bar and its
// popovers passes axe at the wide and the narrow widths; every tab stop in the
// bar is a 24 px target with a visible, unobscured focus ring; Escape closes a
// popover and gives the focus back to its button; the text-spacing override of
// WCAG 1.4.12 neither clips nor scrolls the bar; and a switch keeps its state
// visible under forced colours.

import type { Page } from "@playwright/test";

import { auditAccessibility } from "./harness/accessibility.ts";
import { serveListing } from "./harness/operator-page.ts";
import { expect, seededConfig, test } from "./harness/player-seed-play.ts";
import { checkMove } from "./harness/player-seed-ui.ts";
import { advanceUntil } from "./harness/round-play.ts";
import { launch, openReceipt, TEXT } from "./harness/wrapper-page.ts";

const WIDE = { width: 1280, height: 760 } as const;
const NARROW = { width: 320, height: 640 } as const;

/** WCAG 1.4.12's override: what a reader's own stylesheet may set. */
const TEXT_SPACING =
  "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }";

const idle = async (
  page: Page,
  fakePlayApi: Parameters<typeof launch>[1],
): Promise<void> => {
  await launch(page, fakePlayApi);
  await expect(page.locator(".se-status h1")).toHaveText(TEXT.idle);
};

/** Every tab stop of the bar, tabbed through once from the menu's button. */
const barStops = (page: Page): Promise<readonly string[]> =>
  page.evaluate(() => {
    const stops = [
      ...document.querySelectorAll<HTMLElement>(
        ".se-bar a[href], .se-bar button, .se-bar input, .se-bar [tabindex]",
      ),
    ].filter(element => element.tabIndex >= 0 && !element.matches(":disabled"));
    return stops.flatMap(element => {
      const box = element.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return [];
      element.focus({ focusVisible: true } as FocusOptions);
      const style = getComputedStyle(element);
      const ring =
        style.outlineStyle !== "none" &&
        Number(style.outlineWidth.replace("px", "")) >= 2;
      const hit = document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2,
      );
      const seen =
        hit !== null && (element.contains(hit) || hit.contains(element));
      const name =
        element.getAttribute("aria-label") ?? element.textContent?.trim() ?? "";
      const problems = [
        box.width < 24 || box.height < 24 ? "under 24 px" : "",
        ring ? "" : "no focus ring",
        seen ? "" : "obscured",
      ].filter(Boolean);
      return problems.length === 0 ? [] : [`${name}: ${problems.join(", ")}`];
    });
  });

/** Text in the bar a reader cannot see whole (visually hidden text aside). */
const clippedInBar = (page: Page): Promise<readonly string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>(".se-bar *")]
      .filter(element => {
        if (element.children.length > 0) return false;
        if ((element.textContent ?? "").trim() === "") return false;
        const style = getComputedStyle(element);
        if (style.position === "absolute" && style.clipPath !== "none")
          return false;
        if (element.getBoundingClientRect().width <= 1) return false;
        const hides =
          style.overflowX !== "visible" || style.textOverflow === "ellipsis";
        return hides && element.scrollWidth > element.clientWidth + 1;
      })
      .map(element => element.textContent?.trim() ?? ""),
  );

/**
 * How far the page scrolls sideways, tried rather than read from `scrollWidth`
 * and `clientWidth`: with `scrollbar-gutter: stable` and a classic scroll bar,
 * `scrollWidth` leaves out the kept gutter while `clientWidth` counts it when
 * no scroll bar shows, so their difference is the gutter's negative width, and
 * a real overflow of up to the gutter's width reads as none (box-layout.ts).
 */
const overflowX = (page: Page): Promise<number> =>
  page.evaluate(() => {
    globalThis.scrollTo(Number.MAX_SAFE_INTEGER, 0);
    const moved = globalThis.scrollX;
    globalThis.scrollTo(0, 0);
    return moved;
  });

test.beforeEach(async ({ context, playApiBaseUrl, round, engine: _engine }) => {
  await serveListing(context, seededConfig(playApiBaseUrl, round));
});

test.describe("T-14b: the HUD's accessibility", () => {
  for (const size of [WIDE, NARROW]) {
    const at = `at ${String(size.width)} px`;

    test(`idle, Turbo on, and the menu pass axe, with every tab stop a target with its ring, ${at}`, async ({
      page,
      fakePlayApi,
    }) => {
      await page.setViewportSize(size);
      await idle(page, fakePlayApi);
      expect(await auditAccessibility(page)).toEqual([]);
      expect(await barStops(page)).toEqual([]);
      expect(await overflowX(page)).toBe(0);
      await page.getByRole("switch", { name: "Turbo", exact: true }).click();
      expect(await auditAccessibility(page)).toEqual([]);
      await page.getByRole("button", { name: TEXT.menu }).click();
      expect(await auditAccessibility(page)).toEqual([]);
    });

    test(`an alert passes axe and leaves every tab stop whole, ${at}`, async ({
      page,
      fakePlayApi,
    }) => {
      fakePlayApi.answerEvery("startRound", {
        kind: "problem",
        vector: "problem-default-code-unavailable",
      });
      await page.setViewportSize(size);
      await idle(page, fakePlayApi);
      await page.getByRole("button", { name: TEXT.placeBet }).click();
      await expect(page.locator(".se-alert")).toContainText(TEXT.error);
      expect(await auditAccessibility(page)).toEqual([]);
      expect(await barStops(page)).toEqual([]);
      expect(await overflowX(page)).toBe(0);
    });
  }

  test("a result and its receipt pass axe, and Escape gives the focus back to the receipt's button", async ({
    page,
    fakePlayApi,
    engine,
    round,
  }) => {
    await page.setViewportSize(WIDE);
    await idle(page, fakePlayApi);
    await page.getByRole("button", { name: TEXT.placeBet }).click();
    const game = page.locator("iframe:not([inert])");
    await advanceUntil(page, () => game.isVisible());
    checkMove(fakePlayApi, engine, round);
    await page
      .frameLocator("iframe")
      .getByRole("button", { name: "Tails" })
      .click();
    await expect(page.locator(".se-status h1")).toHaveText(TEXT.won);
    expect(await auditAccessibility(page)).toEqual([]);
    expect(await barStops(page)).toEqual([]);
    const chip = page.locator(".se-receipt");
    await openReceipt(page.mainFrame());
    expect(await auditAccessibility(page)).toEqual([]);
    await page.getByRole("button", { name: /Copy round ID/u }).focus();
    await page.keyboard.press("Escape");
    await expect(chip).toHaveAttribute("aria-expanded", "false");
    await expect(chip).toBeFocused();
  });

  test("Escape closes the menu from inside it and gives the focus back to its button", async ({
    page,
    fakePlayApi,
  }) => {
    await page.setViewportSize(WIDE);
    await idle(page, fakePlayApi);
    const menu = page.getByRole("button", { name: TEXT.menu });
    await menu.focus();
    await page.keyboard.press("Enter");
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Tab");
    await expect(menu).not.toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toHaveAttribute("aria-expanded", "false");
    await expect(menu).toBeFocused();
  });

  test.describe("under a reader's text spacing (WCAG 1.4.12)", () => {
    // The override is a stylesheet the page's policy would refuse; a reader's
    // own stylesheet is not subject to it.
    test.use({ bypassCSP: true });

    for (const size of [WIDE, NARROW]) {
      test(`the bar neither clips nor scrolls at ${String(size.width)} px`, async ({
        page,
        fakePlayApi,
      }) => {
        await page.setViewportSize(size);
        await idle(page, fakePlayApi);
        await page.addStyleTag({ content: TEXT_SPACING });
        expect(await clippedInBar(page)).toEqual([]);
        expect(await overflowX(page)).toBe(0);
      });
    }
  });

  test("a switch keeps its state visible under forced colours", async ({
    page,
    fakePlayApi,
  }) => {
    await page.setViewportSize(WIDE);
    await page.emulateMedia({ forcedColors: "active" });
    await idle(page, fakePlayApi);
    const turbo = page.getByRole("switch", { name: "Turbo", exact: true });
    const look = (): Promise<readonly string[]> =>
      turbo.evaluate(element => {
        const track = element.querySelector(".se-switch-track");
        const thumb = element.querySelector(".se-switch-thumb");
        if (track === null || thumb === null) return [];
        const trackStyle = getComputedStyle(track);
        return [
          trackStyle.outlineStyle,
          trackStyle.backgroundColor,
          getComputedStyle(thumb).backgroundColor,
        ];
      });
    const off = await look();
    await turbo.click();
    await expect(turbo).toHaveAttribute("aria-checked", "true");
    const on = await look();
    expect(off[0]).toBe("solid");
    // The thumb stands out from its track, and the track changes with the state.
    expect(off[2]).not.toBe(off[1]);
    expect(on[2]).not.toBe(on[1]);
    expect(on[1]).not.toBe(off[1]);
  });
});
