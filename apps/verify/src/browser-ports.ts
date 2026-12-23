// The real browser behind the page's injected effects.

import type { ChainReadClock } from "./chain-read.ts";
import { ENVIRONMENT_CONFIG_PATH } from "./load-config.ts";

export type BrowserPorts = {
  readonly fetch: typeof fetch;
  readonly clock: ChainReadClock;
  readonly origin: string;
  readonly configUrl: string;
};

export const browserPorts = (win: Window): BrowserPorts => ({
  // Called unbound: a `fetch` taken off `window` must not be called as a method of another object.
  fetch: (input, init) => win.fetch(input, init),
  clock: {
    setTimeout: (callback, ms) => win.setTimeout(callback, ms),
    clearTimeout: handle => {
      if (typeof handle === "number") win.clearTimeout(handle);
    },
  },
  origin: win.location.origin,
  configUrl: new URL(ENVIRONMENT_CONFIG_PATH, win.location.origin).href,
});

/** Writes `text` to the clipboard; async, so a missing clipboard API rejects. */
export const copyText =
  (win: Window) =>
  async (text: string): Promise<void> => {
    await win.navigator.clipboard.writeText(text);
  };

/** The one link between the round page and the status page, after `host` (V-42). */
export const appendPageLink = (
  host: Element,
  text: string,
  href: string,
): void => {
  const link = host.ownerDocument.createElement("a");
  link.setAttribute("href", href);
  link.textContent = text;
  const line = host.ownerDocument.createElement("p");
  line.className = "vp-page-link";
  line.append(link);
  host.after(line);
};
