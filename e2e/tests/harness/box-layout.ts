// Test-only: the Wrapper's layout inside an operator's box, read inside its
// frame, and the checks T-27 holds it to (t27-filling-the-box.spec.ts).

import type { Frame, Page } from "@playwright/test";

import { expect } from "./fixtures.ts";
import { operatorReceived } from "./operator-page.ts";

/** An operator's box for the Wrapper, in CSS pixels. */
export type Box = { readonly width: number; readonly height: number };

export type Layout = {
  /** The document scrolls that way: a scroll moved it. */
  readonly scrollsX: boolean;
  readonly scrollsY: boolean;
  readonly clientHeight: number;
  /** The content's width, the scroll bar's gutter left out. */
  readonly clientWidth: number;
  readonly stage: readonly number[];
  readonly bar: number;
  readonly sticky: boolean;
  /** The centres of the menu, the status slot, and the start slot. */
  readonly centres: readonly number[];
  /** The primary controls and the round line fit their reserved rows. */
  readonly fits: boolean;
  /** The status slot shows all it holds, with no overflow. */
  readonly statusFits: boolean;
  /**
   * The visible texts cut short in the bar or the lines above it: clipped
   * across, or clamped to a number of lines (W-57: none is).
   */
  readonly cut: readonly string[];
};

/**
 * The Wrapper's document and its stage, measured inside its iframe. Whether it
 * scrolls is tried, not read from `scrollWidth`, which counts the gutter that
 * `scrollbar-gutter: stable` keeps.
 */
export const measure = (): Layout => {
  const root = document.documentElement;
  // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in the page: `frame.evaluate` serializes only `measure`
  const rect = (selector: string): DOMRect =>
    document.querySelector(selector)?.getBoundingClientRect() ?? new DOMRect();
  // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in the page: `frame.evaluate` serializes only `measure`
  const scrolls = (left: number, top: number): boolean => {
    globalThis.scrollTo(left, top);
    const moved = globalThis.scrollX > 0 || globalThis.scrollY > 0;
    globalThis.scrollTo(0, 0);
    return moved;
  };
  const stage = rect(".se-stage");
  const slots = [".se-menu-slot", ".se-status-slot", ".se-start-slot"];
  return {
    scrollsX: scrolls(50, 0),
    scrollsY: scrolls(0, 50),
    clientHeight: root.clientHeight,
    clientWidth: root.clientWidth,
    stage: [stage.x, stage.y, stage.width, stage.height],
    bar: rect(".se-bar").height,
    sticky:
      document.querySelector<HTMLElement>(".se-bar")?.dataset["sticky"] !==
      undefined,
    centres: slots.map(selector => {
      const box = rect(selector);
      return Math.round(box.top + box.height / 2);
    }),
    statusFits: [".se-status-slot"].every(selector => {
      const slot = document.querySelector(selector);
      return (
        slot !== null &&
        slot.scrollHeight <= slot.clientHeight &&
        slot.scrollWidth <= slot.clientWidth
      );
    }),
    fits: [".se-controls", ".se-start-slot"].every(selector => {
      const slot = document.querySelector(selector);
      return slot !== null && slot.scrollHeight <= slot.clientHeight;
    }),
    cut: [...document.querySelectorAll(".se-bar *")]
      .filter(element => {
        const style = getComputedStyle(element);
        const clipsAcross =
          style.overflowX === "hidden" || style.overflowX === "clip";
        return (
          (element.textContent?.trim() ?? "") !== "" &&
          // Visually hidden for assistive technology: not shown, so not cut.
          style.clipPath === "none" &&
          ((clipsAcross && element.scrollWidth > element.clientWidth + 1) ||
            (style.webkitLineClamp !== "none" &&
              element.scrollHeight > element.clientHeight + 1))
        );
      })
      .map(element => element.textContent?.trim() ?? ""),
  };
};

export const layoutOf = (frame: Frame): Promise<Layout> =>
  frame.evaluate(measure);

/**
 * The document is the box exactly, the controls fit their rows, and no text is
 * cut short.
 */
export const expectFills = (layout: Layout): void => {
  expect(layout.scrollsY).toBe(false);
  expect(layout.scrollsX).toBe(false);
  expect(layout.fits).toBe(true);
  expect(layout.cut).toEqual([]);
};

/** From 62rem (992 CSS pixels): one line, one centre, 5.5rem (88) tall. */
export const expectOneLine = (box: Box, layout: Layout): void => {
  if (box.width < 992) return;
  const [menu = 0, status = 0, start = 0] = layout.centres;
  expect([status, start]).toEqual([menu, menu]);
  expect(layout.bar).toBeLessThanOrEqual(90);
};

/** At 400 and 1280 CSS pixels a result's status slot fits, with no overflow. */
export const expectResultFits = (box: Box, layout: Layout): void => {
  if (box.width !== 400 && box.width !== 1280) return;
  expect(layout.statusFits).toBe(true);
};

/**
 * The alert sits above the bar (W-57, decided 2026-12-11): first in the bar,
 * the first of the lines above it, its box wholly above the bar and inside the
 * page, over the stage's bottom edge, its text in full (or, past its own
 * height, scrolling as a tab stop).
 */
export const alertAboveBar = (element: Element): boolean => {
  const bar = document.querySelector(".se-bar");
  if (bar === null || bar.firstElementChild?.firstElementChild !== element) {
    return false;
  }
  const own = bar.getBoundingClientRect();
  const box = element.getBoundingClientRect();
  return (
    box.bottom <= own.top + 0.5 &&
    box.top >= -0.5 &&
    box.left >= own.left - 0.5 &&
    box.right <= own.right + 0.5 &&
    (element.scrollHeight <= element.clientHeight ||
      element.getAttribute("tabindex") === "0")
  );
};

/** The `resize` heights the operator page received, in order. */
export const resizesOf = async (page: Page): Promise<number[]> =>
  (await operatorReceived(page))
    .filter(message => (message as { type?: unknown }).type === "resize")
    .map(message => (message as { height: number }).height);

/** The operator page sets the box's height, ignoring the minimum. */
export const shrinkBox = (height: number): void => {
  const box = document.querySelector<HTMLIFrameElement>(
    'iframe[name="wrapper"]',
  );
  box?.style.setProperty("min-height", "0");
  box?.style.setProperty("height", `${String(height)}px`);
};
