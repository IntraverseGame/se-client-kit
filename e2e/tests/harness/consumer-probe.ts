// Which of W-106's silent consumers this browser build has, detected in a page
// rather than assumed from the engine's name: builds of one engine differ
// (WebKit has `navigator.share` on macOS only, its Web Share setting being on
// for Cocoa ports alone; Playwright's Linux WebKit has none, nor a
// `PaymentRequest`). The probe is a page of its own, in a context of its own
// whose every request is answered locally, so its `evaluate` (which grants a
// user activation) never reaches the page under test. Cached per browser.

import type { Browser } from "@playwright/test";

/** A consumer, in the order the Wrapper tries them (W-106). */
export type SilentConsumer = "payment" | "share";

const PROBE = "https://consumer-probe.test/";

const found = new WeakMap<Browser, Promise<SilentConsumer | null>>();

const detect = async (browser: Browser): Promise<SilentConsumer | null> => {
  const context = await browser.newContext();
  try {
    await context.route("**/*", route =>
      route.fulfill({ contentType: "text/html", body: "<!doctype html>" }),
    );
    const page = await context.newPage();
    await page.goto(PROBE);
    // The Wrapper's own test (`createDomActivation().available()`).
    const has = await page.evaluate(() => ({
      activation: navigator.userActivation !== undefined,
      payment: typeof window.PaymentRequest === "function",
      share: typeof navigator.share === "function",
    }));
    if (!has.activation) return null;
    if (has.payment) return "payment";
    return has.share ? "share" : null;
  } finally {
    await context.close();
  }
};

/**
 * The first silent consumer this build has (a `PaymentRequest`, else
 * `navigator.share`), or `null` where it has neither: there W-104 grants
 * nothing and the self-check of W-106 would withdraw a grant.
 */
export const silentConsumer = (
  browser: Browser,
): Promise<SilentConsumer | null> => {
  const known = found.get(browser);
  if (known !== undefined) return known;
  const probed = detect(browser);
  found.set(browser, probed);
  return probed;
};

/**
 * Why a case that needs the grant is skipped: the build has no consumer, and
 * the fallback (no grant, the self-check's withdrawal, no bet) is asserted by
 * t96-grant.spec.ts and t96-check-then-consume.spec.ts in every build.
 */
export const noGrant = (browserName: string): string =>
  `${browserName} on ${process.platform} has no silent consumer (no PaymentRequest, no navigator.share): never granted (W-104); the fallback is asserted in t96-grant and t96-check-then-consume`;

/** The reason a consumer-dependent case asserts the fallback instead. */
export const noConsumer = (browserName: string): string =>
  `${browserName} on ${process.platform} has no silent consumer (no PaymentRequest, no navigator.share): the fallback is asserted instead`;
