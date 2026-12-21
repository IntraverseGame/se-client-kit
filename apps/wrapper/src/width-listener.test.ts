// T-95, the Wrapper's half (W-104): the bar follows the page's width. The
// vertical controller's own controls (the Manual / Auto switch) are in the page
// from 62rem only, and a change of the width draws the bar again, with no
// other update; once the app is disposed the page's width is not listened to.
// jsdom has no `matchMedia`, so the query is stubbed here.

import { afterEach, describe, expect, it } from "vitest";

import { bookRead } from "./fixtures/autoplay-reads.ts";
import { wired } from "./fixtures/wired.ts";

type Width = {
  /** Moves the page across 62rem and tells the listeners. */
  readonly set: (wide: boolean) => void;
  /** The listeners of the `change` event still registered. */
  readonly listeners: () => number;
};

const original = Object.getOwnPropertyDescriptor(window, "matchMedia");

/** A `matchMedia` for the one query, as wide or narrow, set before mounting. */
const stubWidth = (initial: boolean): Width => {
  let matches = initial;
  const listeners = new Set<() => void>();
  const query = {
    get matches(): boolean {
      return matches;
    },
    addEventListener: (
      _type: string,
      listener: () => void,
      options?: { readonly signal?: AbortSignal },
    ): void => {
      listeners.add(listener);
      options?.signal?.addEventListener("abort", () => {
        listeners.delete(listener);
      });
    },
  };
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: (): unknown => query,
  });
  return {
    set: (wide): void => {
      matches = wide;
      for (const listener of listeners) listener();
    },
    listeners: (): number => listeners.size,
  };
};

afterEach(() => {
  if (original === undefined) {
    Reflect.deleteProperty(window, "matchMedia");
  } else {
    Object.defineProperty(window, "matchMedia", original);
  }
});

/** A wired book session whose game named the vertical controller. */
const atBook = async (): ReturnType<typeof wired> => {
  const ui = await wired(fake => {
    fake.reads.push(bookRead());
  });
  ui.app.gameCapable([], { controller: "vertical" });
  return ui;
};

const hasSwitch = (host: HTMLElement): boolean =>
  host.querySelector(".se-mode") !== null;

describe("the bar follows the page's width (W-104)", () => {
  it("draws the bar again on a change: the mode switch from 62rem, not under", async () => {
    const width = stubWidth(true);
    const ui = await atBook();
    expect(hasSwitch(ui.host)).toBe(true);
    width.set(false);
    expect(hasSwitch(ui.host)).toBe(false);
    width.set(true);
    expect(hasSwitch(ui.host)).toBe(true);
  });

  it("starts without the switch under 62rem", async () => {
    stubWidth(false);
    const ui = await atBook();
    expect(hasSwitch(ui.host)).toBe(false);
  });

  it("does nothing on a change once the app is disposed", async () => {
    const width = stubWidth(true);
    const ui = await atBook();
    expect(width.listeners()).toBe(1);
    ui.app.dispose();
    expect(width.listeners()).toBe(0);
    width.set(false);
    expect(hasSwitch(ui.host)).toBe(true);
  });
});
