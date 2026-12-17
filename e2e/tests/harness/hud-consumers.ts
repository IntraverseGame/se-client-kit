// W-106's silent consumers in the real Wrapper's page, for T-96. Either
// watched: each call of `PaymentRequest.show()` and `navigator.share()` the
// Wrapper's `createDomActivation` makes is recorded with the Wrapper's
// `navigator.userActivation.isActive` right after it (`payment false`: the
// payment consumed it), the platform's own call unchanged; or stood in for by
// a consumer that consumes nothing (a `PaymentRequest` whose `show()` only
// rejects, and no `share`), as in an engine where the self-check fails, so
// that path runs in every project. Init scripts in the Wrapper's top page
// only; a trace is off (playwright.config.ts), and nothing here is secret.

import type { BrowserContext, Page } from "@playwright/test";

import { WRAPPER_ORIGIN } from "./origins.ts";

const KEPT = "__seT96Consumers";

type Args = { readonly origin: string; readonly kept: string };

// Runs in the page: no reference to anything outside its own body.
const watch = ({ origin, kept }: Args): void => {
  if (location.origin !== origin || window.parent !== window) return;
  const calls: string[] = [];
  Object.defineProperty(window, kept, { value: calls });
  // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in the page: `addInitScript` serializes only this function
  const active = (): boolean => navigator.userActivation.isActive;
  const Payment = window.PaymentRequest;
  if (typeof Payment === "function") {
    window.PaymentRequest = new Proxy(Payment, {
      construct: (target, args: ConstructorParameters<typeof Payment>) => {
        const request = new target(...args);
        const show = request.show.bind(request);
        Object.defineProperty(request, "show", {
          value: () => {
            const shown = show();
            calls.push(`payment ${String(active())}`);
            return shown;
          },
        });
        return request;
      },
    });
  }
  const share = navigator.share?.bind(navigator);
  if (typeof share === "function") {
    Object.defineProperty(navigator, "share", {
      value: (data?: ShareData) => {
        const shared = share(data);
        calls.push(`share ${String(active())}`);
        return shared;
      },
    });
  }
};

// Runs in the page: a payment that consumes nothing, and no share.
const standIn = ({ origin }: Args): void => {
  if (location.origin !== origin || window.parent !== window) return;
  Object.defineProperty(window, "PaymentRequest", {
    configurable: true,
    writable: true,
    value: class {
      show(): Promise<never> {
        return Promise.reject(new DOMException("none", "NotSupportedError"));
      }
    },
  });
  Object.defineProperty(navigator, "share", { value: undefined });
};

/** Records each consumer call of the Wrapper's page of `context`. */
export const watchConsumers = async (
  context: BrowserContext,
): Promise<void> => {
  await context.addInitScript(watch, { origin: WRAPPER_ORIGIN, kept: KEPT });
};

/** The Wrapper's page of `context` has only a consumer that consumes nothing. */
export const consumeNothing = async (
  context: BrowserContext,
): Promise<void> => {
  await context.addInitScript(standIn, { origin: WRAPPER_ORIGIN, kept: KEPT });
};

/** The consumer calls so far, as `<consumer> <isActive after>`. */
export const consumerCalls = (page: Page): Promise<readonly string[]> =>
  page.evaluate(
    name => (globalThis as unknown as Record<string, string[]>)[name] ?? [],
    KEPT,
  );
