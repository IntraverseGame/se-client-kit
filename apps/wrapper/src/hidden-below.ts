// How much of the page's bottom the player cannot see (W-104). An operator may
// give the iframe more height than the window shows, and the page cannot read
// the window across origins; an intersection observer can. The vertical
// controller's toasts stand above that part.
//
// An observer reports only a change of the share of an element in view, and the
// share of a page that fills the window never changes. So unseen strips tile
// the viewport: one of them always crosses the window's bottom edge, unless the
// iframe is more than ten windows tall. They are fixed, so the page's own
// scrolling does not move them.

const STRIPS = 10;
// A report per 1/200 of the page's height: under the toasts' margin up to an
// iframe of 2400 pixels.
const STEPS = Array.from({ length: 21 }, (_, step) => step / 20);

/**
 * Keeps `--se-hidden-below` on the document's root: the height at the page's
 * bottom that is out of the player's view, as a share of the viewport (`vh`),
 * so it holds when the iframe changes its height.
 */
export const watchHiddenBelow = (doc: Document): void => {
  const tiles = doc.createElement("div");
  tiles.className = "se-view-strips";
  // Each strip in view, with the share of the page above its lowest seen edge.
  const seen = new Map<Element, number>();
  const observer = new IntersectionObserver(
    entries => {
      for (const { target, isIntersecting, intersectionRect } of entries) {
        if (isIntersecting) {
          seen.set(target, intersectionRect.bottom / globalThis.innerHeight);
        } else {
          seen.delete(target);
        }
      }
      // Wholly out of view, there is no visible edge to stand on.
      if (seen.size === 0) return;
      const hidden = Math.max(0, 1 - Math.max(...seen.values()));
      doc.documentElement.style.setProperty(
        "--se-hidden-below",
        `${(hidden * 100).toFixed(2)}vh`,
      );
    },
    { threshold: STEPS },
  );
  for (let strip = 0; strip < STRIPS; strip += 1) {
    const tile = doc.createElement("div");
    tiles.append(tile);
    observer.observe(tile);
  }
  doc.body.append(tiles);
};
