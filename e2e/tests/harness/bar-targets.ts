// The bar's tab stops and the page's sideways scroll, as T-14b reads them
// (hud-accessibility.spec.ts, hud-accessibility-overlap.spec.ts): every tab
// stop a 24 px target with a visible, unobscured focus ring, and no sideways
// scroll at the narrow width.

import type { Page } from "@playwright/test";

/** Every tab stop of the bar, tabbed through once from the menu's button. */
export const barStops = (page: Page): Promise<readonly string[]> =>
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

// Tried, not read from `scrollWidth - clientWidth`: under
// `scrollbar-gutter: stable`, Chromium counts a gutter that takes space in the
// root's `clientWidth` but not in its content box, so the difference is off by
// the gutter.
export const scrollsSideways = (page: Page): Promise<boolean> =>
  page.evaluate(() => {
    globalThis.scrollTo(1, 0);
    const moved = globalThis.scrollX > 0;
    globalThis.scrollTo(0, 0);
    return moved;
  });
