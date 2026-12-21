// T-70's measures of the Wrapper's bar beside the Turbo button (RFC-010, W-57):
// a hold on the game's page so the bar can be measured before the game's
// `hello`, and the bar's, the start slot's, and a control's boxes.

import type { Frame, Locator, Page } from "@playwright/test";

import { GAME_ORIGIN } from "./origins.ts";
import { expect } from "./player-seed-play.ts";

/** Holds the game's page until the returned release: no `hello` before it. */
export const holdGame = async (page: Page): Promise<() => void> => {
  const releases: (() => void)[] = [];
  const held = new Promise<void>(resolve => {
    releases.push(resolve);
  });
  await page.route(`${GAME_ORIGIN}/**`, async route => {
    await held;
    await route.fallback();
  });
  return () => {
    for (const release of releases) release();
  };
};

/**
 * The autoplay segment while the game is held: the bar is hidden in its box
 * until the game's `hello` (W-104), so the segment is in the page, not yet
 * shown.
 */
export const heldAutoplaySegment = (frame: Frame): Locator =>
  frame.getByRole("button", {
    name: "Autoplay",
    exact: true,
    includeHidden: true,
  });

/** The autoplay segment shows once the game's `hello` shows the bar. */
export const autoplayShown = (frame: Frame): Promise<void> =>
  expect(
    frame.getByRole("button", { name: "Autoplay", exact: true }),
  ).toBeVisible();

/** The bar's height, in CSS pixels. */
export const barHeight = (frame: Frame): Promise<number> =>
  frame.locator(".se-bar").evaluate(bar => bar.getBoundingClientRect().height);

/** Whether `control`'s content fits its box, both ways. */
export const fits = (control: Locator): Promise<boolean> =>
  control.evaluate(
    element =>
      element.scrollHeight <= element.clientHeight &&
      element.scrollWidth <= element.clientWidth,
  );

/** The Turbo switch, shown, with its box at least 44 by 44. */
export const shownTurbo = async (frame: Frame): Promise<Locator> => {
  const turbo = frame.getByRole("switch", { name: "Turbo", exact: true });
  await expect(turbo).toBeVisible();
  const box = await turbo.boundingBox();
  expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  return turbo;
};

/**
 * What keeps its width when the Turbo switch shows, in a box `width` CSS pixels
 * wide (W-57): under 50rem the start slot (the square comes out of the start
 * control); from 50rem the start control (the slot widens by the switch).
 */
export const keptWidth = (frame: Frame, width: number): Promise<number> =>
  frame
    .locator(width < 800 ? ".se-start-slot" : ".se-start")
    .evaluate(kept => kept.getBoundingClientRect().width);

/** The height of `control`'s text, all its lines, in CSS pixels. */
export const labelHeight = (control: Locator): Promise<number> =>
  control.evaluate(element => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return range.getBoundingClientRect().height;
  });

/**
 * Whether nothing sticks out of the bar sideways: no overflow to scroll, and
 * every button's right edge inside the bar's content box (half a pixel for
 * rounding), not in its padding.
 */
export const insideBar = (frame: Frame): Promise<boolean> =>
  frame.locator(".se-bar").evaluate(bar => {
    const style = getComputedStyle(bar);
    const edge =
      bar.getBoundingClientRect().right -
      Number(style.borderRightWidth.replace("px", "")) -
      Number(style.paddingRight.replace("px", "")) +
      0.5;
    return (
      bar.scrollWidth <= bar.clientWidth &&
      [...bar.querySelectorAll("button")].every(
        button => button.getBoundingClientRect().right <= edge,
      )
    );
  });

/** The busy start control's label ends before its spinner starts (W-57). */
export const labelClearOfSpinner = (): boolean => {
  const label = document.querySelector(".se-start__label");
  const spinner = document.querySelector(".se-start .se-spinner");
  if (label === null || spinner === null) return false;
  const text = label.getBoundingClientRect();
  const mark = spinner.getBoundingClientRect();
  return mark.width > 0 && text.right <= mark.left + 0.5;
};
