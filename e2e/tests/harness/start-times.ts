// When each player start left the page, on the page's own clock (T-97): an init
// script wraps `fetch` in the Wrapper's page and records `Date.now()` as a
// call to a round's start goes out, so a test measures the gap between two
// starts on the clock the Wrapper's timers run on, never on the test's own.

import type { BrowserContext, Page } from "@playwright/test";

import { WRAPPER_ORIGIN } from "./origins.ts";

/** Runs in every frame; acts only in the Wrapper's page. */
const recordStarts = ({ origin }: { readonly origin: string }): void => {
  if (location.origin !== origin) return;
  const times: number[] = [];
  Object.defineProperty(window, "seStartTimes", { value: times });
  const real = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    if (/\/play\/v1\/rounds:start(?:\?|$)/u.test(url)) {
      times.push(Date.now());
    }
    return real(input, init);
  };
};

/** Every page of `context` records the times of its start calls. */
export const recordStartTimes = async (
  context: BrowserContext,
): Promise<void> => {
  await context.addInitScript(recordStarts, { origin: WRAPPER_ORIGIN });
};

/** The page clock's time of each start call so far, in order. */
export const startTimes = (page: Page): Promise<readonly number[]> =>
  page.evaluate(() => [
    ...((window as unknown as { seStartTimes?: number[] }).seStartTimes ?? []),
  ]);
