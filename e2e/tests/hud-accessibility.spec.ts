// T-14b (specs/wrapper.md): the HUD's accessibility, the part of `pnpm
// check:a11y` that T-14 and T-14a leave out. Every state of the bar and its
// popovers passes axe at the wide and the narrow widths; every tab stop in the
// bar is a 24 px target with a visible, unobscured focus ring; an alert takes
// the whole width of the lines above the bar under 40rem; the receipt's verify
// link draws its arrow in its own ink; Escape closes a popover and gives the
// focus back to its button; the text-spacing override of WCAG 1.4.12 neither
// clips nor scrolls the bar; and a switch keeps its state visible under forced
// colours. The overlap states are hud-accessibility-overlap.spec.ts's.

import type { Page } from "@playwright/test";

import { auditAccessibility } from "./harness/accessibility.ts";
import { barStops, scrollsSideways } from "./harness/bar-targets.ts";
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

/** The alert's box spans the lines above the bar (W-57). */
const alertSpansLines = (page: Page): Promise<boolean> =>
  page.evaluate(() => {
    const lines = document.querySelector(".se-lines")?.getBoundingClientRect();
    const alert = document.querySelector(".se-alert")?.getBoundingClientRect();
    if (lines === undefined || alert === undefined) return false;
    return Math.abs(alert.width - lines.width) <= 1;
  });

/** The receipt's verify link, a paper button, draws its arrow in its ink. */
const arrowInLinkInk = (page: Page): Promise<boolean> =>
  page.evaluate(() => {
    const link = document.querySelector(
      ".se-popover__foot [data-focus-key='verify']",
    );
    const arrow = link?.querySelector(".se-glyph--external");
    if (link === null || arrow === null || arrow === undefined) return false;
    return getComputedStyle(arrow).color === getComputedStyle(link).color;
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
      expect(await scrollsSideways(page)).toBe(false);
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
      expect(await scrollsSideways(page)).toBe(false);
    });
  }

  // Under 40rem, where the bar docks across the screen; at 600 px the lines
  // are wider than an alert's own 32rem cap, so only the rule spans them.
  test("under 40rem an alert takes the whole width of the lines above the bar", async ({
    page,
    fakePlayApi,
  }) => {
    fakePlayApi.answerEvery("startRound", {
      kind: "problem",
      vector: "problem-default-code-unavailable",
    });
    await page.setViewportSize({ width: 600, height: 640 });
    await idle(page, fakePlayApi);
    await page.getByRole("button", { name: TEXT.placeBet }).click();
    await expect(page.locator(".se-alert")).toContainText(TEXT.error);
    expect(await alertSpansLines(page)).toBe(true);
  });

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
    expect(await arrowInLinkInk(page)).toBe(true);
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
        expect(await scrollsSideways(page)).toBe(false);
      });
    }
  });

  test("the start control keeps a visible edge under forced colours", async ({
    page,
    fakePlayApi,
  }) => {
    await page.setViewportSize(WIDE);
    await page.emulateMedia({ forcedColors: "active" });
    await idle(page, fakePlayApi);
    const edge = await page.locator(".se-start").evaluate(element => {
      const style = getComputedStyle(element);
      return {
        style: style.borderTopStyle,
        width: style.borderTopWidth,
        colour: style.borderTopColor,
        fill: style.backgroundColor,
      };
    });
    expect(edge.style).toBe("solid");
    expect(edge.width).not.toBe("0px");
    // A transparent border, or one in the control's own fill, is no edge.
    expect(edge.colour).not.toMatch(/^(?:transparent|rgba\(.*,\s*0\))$/u);
    expect(edge.colour).not.toBe(edge.fill);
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
          String(Math.round(thumb.getBoundingClientRect().left)),
        ];
      });
    const off = await look();
    await turbo.click();
    await expect(turbo).toHaveAttribute("aria-checked", "true");
    const on = await look();
    expect(off[0]).toBe("solid");
    // The thumb, the raised half, stands out from its track, and moves to the
    // other half with the state (the two-speed switch of the pills and the
    // vertical controller).
    expect(off[2]).not.toBe(off[1]);
    expect(on[2]).not.toBe(on[1]);
    // Read once its slide (0.15 s) is over.
    await expect.poll(async () => (await look())[3]).not.toBe(off[3]);
  });
});
