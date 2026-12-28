// The height of the page's bottom out of the player's view (W-104), from a fake
// intersection observer's reports. When the browsers' own observers report is
// T-95's (`t95-alert-in-view.spec.ts`).

import { afterEach, describe, expect, it, vi } from "vitest";

import { watchHiddenBelow } from "./hidden-below.ts";

type Seen = {
  readonly target: Element | undefined;
  readonly isIntersecting: boolean;
  readonly intersectionRect: { readonly bottom: number };
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the page's bottom out of the player's view", () => {
  it("is under the lowest strip in view, and stays while none is", () => {
    const callbacks: ((entries: readonly Seen[]) => void)[] = [];
    const strips: Element[] = [];
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: (entries: readonly Seen[]) => void) {
          callbacks.push(callback);
        }
        readonly observe = (strip: Element): void => {
          strips.push(strip);
        };
      },
    );
    vi.stubGlobal("innerHeight", 1000);
    const doc = globalThis.document;
    watchHiddenBelow(doc);
    /** The strips of these numbers report the bottom edge seen, 0 for none. */
    const after = (reports: Readonly<Record<number, number>>): string => {
      callbacks[0]?.(
        Object.entries(reports).map(([strip, bottom]) => ({
          target: strips[Number(strip)],
          isIntersecting: bottom > 0,
          intersectionRect: { bottom },
        })),
      );
      return doc.documentElement.style.getPropertyValue("--se-hidden-below");
    };
    expect(after({ 4: 500, 5: 560 })).toBe("44.00vh");
    // The window moves up past strip 5.
    expect(after({ 5: 0 })).toBe("50.00vh");
    expect(after({ 4: 0 })).toBe("50.00vh");
    expect(after({ 9: 1000 })).toBe("0.00vh");
  });
});
