// Whether a dialog's button that goes on (Confirm, Start, "Keep playing") is
// seen as drawn, uncovered and untransformed (S9: IntersectionObserver v2's
// `trackVisibility`, Chromium only). A press on it counts only while it is.
// Where the browser has no v2 (no `isVisible` on its entries) there is no
// watch, and the press guard is the 1 s pause alone (hud-dialogs.ts).

/** Watches `target`, calling `seen` with each answer; answers the stop. */
export type VisibilityWatch = (
  target: Element,
  seen: (visible: boolean) => void,
) => () => void;

/** What the watch reads of the window: its observer and the entry's type. */
export type ObserverWindow = {
  readonly IntersectionObserver?: typeof IntersectionObserver;
  readonly IntersectionObserverEntry?: typeof IntersectionObserverEntry;
};

/** IntersectionObserver v2's options, which the DOM types do not list yet. */
type TrackingInit = IntersectionObserverInit & {
  readonly trackVisibility: true;
  /** At least 100 ms, as v2 requires with `trackVisibility`. */
  readonly delay: number;
};

/** The v2 watch of `win`, or none where the browser has no v2. */
export const visibilityWatch = (
  win: ObserverWindow,
): VisibilityWatch | undefined => {
  const Observer = win.IntersectionObserver;
  const Entry = win.IntersectionObserverEntry;
  if (
    Observer === undefined ||
    Entry === undefined ||
    !("isVisible" in Entry.prototype)
  ) {
    return undefined;
  }
  return (target, seen) => {
    const init: TrackingInit = { trackVisibility: true, delay: 100 };
    const observer = new Observer(entries => {
      for (const entry of entries) {
        seen((entry as { readonly isVisible?: boolean }).isVisible === true);
      }
    }, init);
    observer.observe(target);
    return () => {
      observer.disconnect();
    };
  };
};
