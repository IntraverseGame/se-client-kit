// The accessibility specs' reads over the Wrapper's named controllers
// (hud-accessibility-controllers.spec.ts): the bar's tab order walked with the
// Tab key, the text a reader's text spacing clips, and the boundary every
// control keeps under forced colours.

import { expect, type Locator, type Page } from "@playwright/test";

import { barStops } from "./bar-targets.ts";
import { checkMove } from "./player-seed-ui.ts";
import { advanceUntil } from "./round-play.ts";
import { launch, statusHeading, TEXT } from "./wrapper-page.ts";

/** 1280 by 800: wide enough for the vertical and the split controller. */
export const SIZE = { width: 1280, height: 800 } as const;

type Fake = Parameters<typeof launch>[1];

/** WCAG 1.4.12's override: what a reader's own stylesheet may set. */
export const TEXT_SPACING =
  "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }";

/** One stop of the bar the Tab key reached. */
export type Stop = {
  readonly name: string;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
};

/** The bar's controls a reader can tab to now, in the page's tab order. */
export const expectedStops = (page: Page): Promise<number> =>
  page.evaluate(
    () =>
      [
        ...document.querySelectorAll<HTMLElement>(
          ".se-bar a[href], .se-bar button, .se-bar input, .se-bar [tabindex]",
        ),
      ].filter(
        element =>
          element.tabIndex >= 0 &&
          !element.matches(":disabled") &&
          element.getBoundingClientRect().width > 0,
      ).length,
  );

/**
 * The bar's stops, in the order the Tab key reaches them, from the top of the
 * page until the focus comes round to a stop it has seen.
 */
export const tabbedStops = async (page: Page): Promise<readonly Stop[]> => {
  // From the bar's first control, so that where a click left the browser's
  // focus starting point does not rotate the order.
  await page.evaluate(() => {
    document
      .querySelector<HTMLElement>(
        ".se-bar a[href], .se-bar button:not(:disabled), .se-bar input:not(:disabled), .se-bar [tabindex]",
      )
      ?.focus();
  });
  const stops: Stop[] = [];
  const seen = new Set<string>();
  for (let step = 0; step < 80; step += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one Tab press at a time
    if (step > 0) await page.keyboard.press("Tab");
    // oxlint-disable-next-line no-await-in-loop -- reads the stop that press reached
    const stop = await page.evaluate((): Stop | "outside" => {
      const active = document.activeElement;
      if (active === null || !active.closest(".se-bar")) return "outside";
      const box = active.getBoundingClientRect();
      return {
        name:
          active.getAttribute("aria-label") ??
          (active as HTMLElement).dataset["focusKey"] ??
          active.textContent?.trim() ??
          "",
        left: Math.round(box.left),
        top: Math.round(box.top),
        width: Math.round(box.width),
        height: Math.round(box.height),
      };
    });
    if (stop === "outside") continue;
    const key = `${stop.name}@${String(stop.left)},${String(stop.top)}`;
    if (seen.has(key)) break;
    seen.add(key);
    stops.push(stop);
  }
  return stops;
};

/** Text in the bar a reader cannot see whole (visually hidden text aside). */
export const clippedInBar = (page: Page): Promise<readonly string[]> =>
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
 * Under forced colours, the bar's buttons and fields with no visible boundary
 * (no border and no outline on the control, on the stepper group it is in, or
 * on a switch's track), named by label with what its box draws.
 */
export const unboundedControls = (page: Page): Promise<readonly string[]> =>
  page.evaluate(() => {
    // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in the page: `page.evaluate` serializes only this callback
    const drawn = (element: Element): boolean => {
      const style = getComputedStyle(element);
      const edge = (side: "Top" | "Right" | "Bottom" | "Left"): boolean =>
        style[`border${side}Style`] !== "none" &&
        Number(style[`border${side}Width`].replace("px", "")) >= 1;
      return (
        edge("Top") ||
        edge("Right") ||
        edge("Bottom") ||
        edge("Left") ||
        (style.outlineStyle !== "none" &&
          Number(style.outlineWidth.replace("px", "")) >= 1)
      );
    };
    return [
      ...document.querySelectorAll<HTMLElement>(
        ".se-bar button:not(:disabled), .se-bar input:not(:disabled)",
      ),
    ]
      .filter(element => element.getBoundingClientRect().width > 0)
      .filter(
        element =>
          ![
            element,
            element.closest(".se-stepper"),
            ...element.querySelectorAll(".se-switch-track"),
          ].some(part => part !== null && drawn(part)),
      )
      .map(element => {
        const style = getComputedStyle(element);
        return `${
          element.getAttribute("aria-label") ??
          element.dataset["focusKey"] ??
          element.textContent?.trim() ??
          element.tagName
        } (border ${style.borderTopStyle} ${style.borderTopWidth}, outline ${style.outlineStyle}, shadow ${style.boxShadow})`;
      });
  });

/**
 * What shows a switch's state under forced colours: its track's boundary, and
 * the marks of its two states (the thumb's place, or the chevrons the track
 * draws and their ink), which differ between off and on.
 */
export const switchLook = (
  turbo: Locator,
): Promise<{ readonly boundary: string; readonly state: string }> =>
  turbo.evaluate(element => {
    const track = element.querySelector(".se-switch-track");
    const thumb = element.querySelector(".se-switch-thumb");
    if (track === null) return { boundary: "none", state: "" };
    const style = getComputedStyle(track);
    const boundary =
      style.outlineStyle === "none" ? style.borderTopStyle : style.outlineStyle;
    const marks = ["::before", "::after"].map(part => {
      const mark = getComputedStyle(track, part);
      return `${mark.content}/${mark.color}`;
    });
    const thumbPlace =
      thumb !== null && getComputedStyle(thumb).display !== "none"
        ? String(Math.round(thumb.getBoundingClientRect().left))
        : "no thumb";
    return { boundary, state: [...marks, thumbPlace].join(" ") };
  });

/** The bar, shown under the controller the game named, at rest. */
export const idle = async (
  page: Page,
  fake: Fake,
  controller: string,
): Promise<void> => {
  await page.setViewportSize(SIZE);
  await launch(page, fake);
  await expect(statusHeading(page)).toHaveText(TEXT.idle);
  await expect(
    page.locator(`.se-main[data-controller="${controller}"]`),
  ).toHaveCount(1);
  await expect(page.locator(".se-bar")).toBeVisible();
  // The bet's limits are in: its steps are enabled.
  await expect(page.getByRole("button", { name: "Raise bet" })).toBeEnabled();
};

/** Plays the round to its won result (the reference game's Tails). */
export const toResult = async (
  page: Page,
  fake: Fake,
  engine: Parameters<typeof checkMove>[1],
  round: Parameters<typeof checkMove>[2],
): Promise<void> => {
  await page.getByRole("button", { name: TEXT.placeBet }).click();
  const game = page.locator("iframe:not([inert])");
  await advanceUntil(page, () => game.isVisible());
  checkMove(fake, engine, round);
  await page
    .frameLocator("iframe")
    .getByRole("button", { name: "Tails" })
    .click();
  await expect(statusHeading(page)).toHaveText(TEXT.won);
};

/** Every control is reached by Tab, a 24 px target with its ring, unobscured. */
export const expectReachable = async (page: Page): Promise<void> => {
  const stops = await tabbedStops(page);
  expect(stops.length).toBe(await expectedStops(page));
  for (const stop of stops) {
    expect(stop.width, stop.name).toBeGreaterThanOrEqual(24);
    expect(stop.height, stop.name).toBeGreaterThanOrEqual(24);
  }
  expect(await barStops(page)).toEqual([]);
};

/**
 * The Tab order reads: the vertical column from its head to its foot (no stop
 * above the one before it), the split controller's two groups one after the
 * other (the order crosses from one end to the other once).
 */
export const expectOrderReads = async (
  page: Page,
  controller: string,
): Promise<void> => {
  const stops = await tabbedStops(page);
  if (controller === "vertical") {
    const tops = stops.map(stop => stop.top);
    for (const [index, top] of tops.entries()) {
      expect(top, stops[index]?.name).toBeGreaterThanOrEqual(
        (tops[index - 1] ?? top) - 1,
      );
    }
    return;
  }
  const sides = stops.map(stop =>
    stop.left + stop.width / 2 < SIZE.width / 2 ? 0 : 1,
  );
  const crossings = sides.filter(
    (side, index) => index > 0 && side !== sides[index - 1],
  );
  expect(crossings.length).toBeLessThanOrEqual(1);
};
