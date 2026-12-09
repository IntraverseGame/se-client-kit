// T-27 (W-57 "The bar by width", RFC-005 section 1): the two-row bar fits its
// box with the autoplay segment too. Over the reference game, which declares
// `inset`, the bar floats from 40rem, inset by its gap on each side; with
// autoplay offered (a book round and the operator's policy in the Snapshots) the
// start control's slot keeps the segment's width. In boxes 640, 720, and 760
// CSS pixels wide the bar floats, nothing scrolls sideways, and every control
// of the bar lies inside the bar's content box, at rest and while a run goes
// (the start control busy, its label clear of the spinner). Every browser
// project.

import type { Frame, Page } from "@playwright/test";

import { statingPolicy } from "./harness/autoplay-policy.ts";
import { layoutOf } from "./harness/box-layout.ts";
import type { FakePlayApi } from "./harness/fake-play-types.ts";
import { embedWrapper, serveListing } from "./harness/operator-page.ts";
import { expect, seededConfig, test } from "./harness/player-seed-play.ts";
import { TEXT, WRAPPER_PAGE } from "./harness/wrapper-page.ts";

const WIDTHS = [640, 720, 760] as const;
const HEIGHT = 600;

/** The controls of the bar that stick out of its content box, by class. */
const outsideContentBox = (): string[] => {
  const bar = document.querySelector<HTMLElement>(".se-bar");
  if (bar === null) return ["no bar"];
  const style = getComputedStyle(bar);
  const own = bar.getBoundingClientRect();
  // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in the page: `frame.evaluate` serializes only this function
  const px = (value: string): number => Number(value.replace("px", ""));
  const left = own.left + px(style.borderLeftWidth) + px(style.paddingLeft);
  const right = own.right - px(style.borderRightWidth) - px(style.paddingRight);
  const controls = bar.querySelectorAll<HTMLElement>(
    "button, a, input, select, .se-start-slot, .se-bet-slot, .se-balance",
  );
  return [...controls]
    .filter(control => {
      const box = control.getBoundingClientRect();
      if (box.width === 0 && box.height === 0) return false;
      return box.left < left - 0.5 || box.right > right + 0.5;
    })
    .map(control => {
      const box = control.getBoundingClientRect();
      return `${control.className || control.tagName} [${String(Math.round(box.left))}, ${String(Math.round(box.right))}] outside [${String(Math.round(left))}, ${String(Math.round(right))}]`;
    });
};

/** The busy start control's label ends before its spinner starts. */
const labelClearOfSpinner = (): boolean => {
  const label = document.querySelector(".se-start__label");
  const spinner = document.querySelector(".se-start .se-spinner");
  if (label === null || spinner === null) return false;
  const text = label.getBoundingClientRect();
  const mark = spinner.getBoundingClientRect();
  return mark.width > 0 && text.right <= mark.left + 0.5;
};

/** The operator page with the Wrapper in a box `width` wide, at `idle`. */
const embedded = async (
  page: Page,
  fake: FakePlayApi,
  width: number,
): Promise<Frame> => {
  const frame = await embedWrapper(page, fake.launchUrl(WRAPPER_PAGE), {
    box: { width, height: HEIGHT },
  });
  await expect(frame.locator(".se-status h1")).toHaveText(TEXT.idle);
  await expect(frame.locator('.se-stage[data-frame="inset"]')).toHaveCount(1);
  return frame;
};

test.describe("T-27: the floating bar with autoplay", () => {
  test.use({ seedCaseName: "book-on-config" });

  test.beforeEach(async ({ context, playApiBaseUrl, round, engine }) => {
    await serveListing(context, seededConfig(playApiBaseUrl, round));
    engine.shapeSnapshots(
      statingPolicy({
        counts: [2, 5],
        minIntervalMs: 2000,
        requireLossLimit: false,
      }),
    );
  });

  for (const width of WIDTHS) {
    test(`in a box ${String(width)} wide the floating bar holds every control, with no sideways scroll`, async ({
      page,
      fakePlayApi,
    }) => {
      const frame = await embedded(page, fakePlayApi, width);
      await expect(frame.locator(".se-bar[data-autoplay]")).toHaveCount(1);
      await expect(
        frame.getByRole("button", { name: "Autoplay", exact: true }),
      ).toBeVisible();
      await expect(frame.locator('.se-main[data-bar="float"]')).toHaveCount(1);
      const layout = await layoutOf(frame);
      expect(layout.scrollsX).toBe(false);
      expect(layout.fits).toBe(true);
      expect(await frame.evaluate(outsideContentBox)).toEqual([]);

      // A run goes: the start control is busy, the segment shows the count
      // left, and the label stays clear of the spinner.
      await frame
        .getByRole("button", { name: "Autoplay", exact: true })
        .click();
      await frame.getByRole("button", { name: "2 rounds" }).click();
      await expect(frame.locator(".se-autoplay--running")).toHaveText("1");
      await expect(frame.locator('.se-start[aria-busy="true"]')).toHaveCount(1);
      const running = await layoutOf(frame);
      expect(running.scrollsX).toBe(false);
      expect(running.fits).toBe(true);
      expect(await frame.evaluate(outsideContentBox)).toEqual([]);
      expect(await frame.evaluate(labelClearOfSpinner)).toBe(true);
    });
  }
});
