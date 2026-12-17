// The page's stage layout on the browser's platform, for the Wrapper's entry
// (main.ts) and the playground alike: where the bar sits and the band it
// covers (RFC-005, the granted band, S7), and the bar's sticky rule and
// reachable alert line (W-57). Both read the computed style and follow the
// viewport's resizes.

import { followBarLayout, stageMinimumOf } from "./height-observer.ts";
import { createStageLayout, type StageLayout } from "./stage-layout.ts";

const createObserver = (onResize: () => void): ResizeObserver =>
  new ResizeObserver(onResize);

const onViewportResize = (onResize: () => void): void => {
  globalThis.addEventListener("resize", onResize);
};

/** The stage's minimum `S` of an element, from its computed style. */
export const minHeightOf = (element: Element): number =>
  stageMinimumOf(globalThis.getComputedStyle(element).minHeight);

/** The stage layout of `doc`'s rendered UI. */
export const createPageLayout = (doc: Document): StageLayout =>
  createStageLayout({
    doc,
    createObserver,
    onViewportResize,
    floatable: bar =>
      globalThis
        .getComputedStyle(bar)
        .getPropertyValue("--se-floatable")
        .trim() === "1",
    gapOf: bar => {
      const gap = Number(
        globalThis.getComputedStyle(bar).getPropertyValue("--se-float-gap"),
      );
      // The gap is in rem; the root font size turns it into CSS pixels.
      const root = Number(
        globalThis
          .getComputedStyle(doc.documentElement)
          .fontSize.replace(/px$/u, ""),
      );
      return Number.isFinite(gap) && Number.isFinite(root) ? gap * root : 0;
    },
    minHeightOf,
  });

/** The bar's sticky rule and reachable alert line (W-57), once rendered. */
export const followPageBar = (doc: Document): void => {
  followBarLayout({ doc, createObserver, onViewportResize });
};
