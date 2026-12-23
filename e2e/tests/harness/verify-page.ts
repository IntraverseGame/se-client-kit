// The verify page's harness (VT-5 to VT-8, specs/verify-page.md): the page from
// the Wrapper's release bundle (`apps/wrapper/dist/verify/`, unmodified) at
// `<wrapper origin>/verify/`, with the host's rewrite of `/verify/rounds/*` and
// `/verify/status` to `verify/index.html` (V-2), the environment configuration the page reads (the
// round tests' pins, with `verifyBaseUrl` the Wrapper's origin plus `/verify`
// and `verifyApiBaseUrl` the fake verify API's, on the same origin as in
// preview), the fake verify API (fake-verify-api.ts). Every
// route is a Playwright route; the hermetic guard refuses all other requests,
// so a request that leaves these origins fails the test (VT-8).
//
// The page's routes carry no response headers unless a test asks for the policy
// (`verifyPolicy`, VT-8): then the page is served with the release bundle's
// own `headers.json` entry for `/verify/*`, its one placeholder filled as the
// deploy side fills it (`verifyPolicyHeaders`). VT-5 and VT-6 run without it.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import type { BrowserContext, Page } from "@playwright/test";

import {
  type RoundPins,
  roundEnvironmentConfig,
  serveEnvironmentConfig,
} from "./environment-config.ts";
import { createFakeVerifyApi, type FakeVerifyApi } from "./fake-verify-api.ts";
import { expect, test as base } from "./fixtures.ts";
import { WRAPPER_DIST, WRAPPER_ORIGIN } from "./origins.ts";
import { pinsFor, type VerifyRounds } from "./verify-round-sets.ts";

/** The page's file in the release bundle. */
const VERIFY_INDEX = join(WRAPPER_DIST, "verify", "index.html");

/** The release bundle's headers file, as the deploy side reads it. */
const HEADERS_FILE = join(WRAPPER_DIST, "headers.json");

/** The placeholder of the verify page's policy (`release-headers.ts`). */
const CONNECT_PLACEHOLDER = "{{verifyConnectOrigins}}";

/** The page's base, the Wrapper's origin plus `/verify` (V-1). */
export const VERIFY_BASE_URL = `${WRAPPER_ORIGIN}/verify`;

/**
 * Whether the bundle holds the verify page itself: its `index.html` with the
 * mount point the page's entry looks for.
 */
export const verifyPageBuilt = (): boolean =>
  existsSync(VERIFY_INDEX) &&
  readFileSync(VERIFY_INDEX, "utf8").includes('id="verify-root"');

/** Why the browser rows fail when the bundle holds no page (they never skip). */
export const VERIFY_PAGE_NOT_BUILT =
  "the release bundle holds no verify page: apps/wrapper/dist/verify/index.html with #verify-root is missing (run `pnpm build` first)";

/** The page's URL for `roundId`, or the start page's without one (V-1). */
export const verifyUrl = (roundId?: string): string =>
  roundId === undefined
    ? `${VERIFY_BASE_URL}/`
    : `${VERIFY_BASE_URL}/rounds/${encodeURIComponent(roundId)}`;

/** The verifier status page's URL (V-42). */
export const VERIFY_STATUS_URL = `${VERIFY_BASE_URL}/status`;

/** The configuration document the page reads, for `verifyApiBaseUrl`. */
export const verifyEnvironmentConfig = (
  playApiBaseUrl: string,
  verifyApiBaseUrl: string,
  pins: RoundPins = pinsFor("canned"),
): Readonly<Record<string, unknown>> => ({
  ...roundEnvironmentConfig(playApiBaseUrl, pins),
  verifyBaseUrl: VERIFY_BASE_URL,
  verifyApiBaseUrl,
});

/**
 * The response headers of the bundle's `headers.json` entry for `/verify/*`,
 * with `{{verifyConnectOrigins}}` filled with the origin of `verifyApiBaseUrl`,
 * as the deploy side does (V-16). The file is read as built, never rewritten; a
 * missing entry or placeholder throws.
 */
export const verifyPolicyHeaders = (
  verifyApiBaseUrl: string,
): Readonly<Record<string, string>> => {
  const file = JSON.parse(readFileSync(HEADERS_FILE, "utf8")) as Record<
    string,
    Record<string, string> | undefined
  >;
  const entry = file["/verify/*"];
  if (entry === undefined)
    throw new Error("headers.json has no /verify/* entry");
  const { origin } = new URL(verifyApiBaseUrl);
  const filled = Object.fromEntries(
    Object.entries(entry).map(([name, value]) => [
      name,
      value.replaceAll(CONNECT_PLACEHOLDER, origin),
    ]),
  );
  if (JSON.stringify(filled).includes("{{")) {
    throw new Error("headers.json /verify/* still holds a placeholder");
  }
  return filled;
};

/**
 * Serves `verify/index.html` for `/verify/`, `/verify/status`, and every path
 * under `/verify/rounds/` (V-2), with `headers` as its response headers if
 * given; any other path is the static origin's. Registered after the shared
 * origins, so it takes these paths first.
 */
export const serveVerifyPage = async (
  context: BrowserContext,
  headers?: Readonly<Record<string, string>>,
): Promise<void> => {
  await context.route(`${WRAPPER_ORIGIN}/verify/**`, async route => {
    const { pathname } = new URL(route.request().url());
    if (
      pathname !== "/verify/" &&
      pathname !== "/verify/status" &&
      !pathname.startsWith("/verify/rounds/")
    ) {
      await route.fallback();
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "text/html; charset=utf-8",
      ...(headers === undefined ? {} : { headers: { ...headers } }),
      body: existsSync(VERIFY_INDEX) ? readFileSync(VERIFY_INDEX) : "",
    });
  });
};

type VerifyOptions = {
  /** The configuration's `verifyApiBaseUrl`; where the fake verify API is. */
  readonly verifyApiBaseUrl: string;
  /**
   * Which rounds the page is configured for: `canned` (the vendored round the
   * round tests play, the default), `recorded` (the backend's recorded won and
   * lost rounds: their signer and domain pinned), or `book` (the canned book
   * rounds, #156: the round tests' pins).
   */
  readonly verifyRounds: VerifyRounds;
  /**
   * Serve the page with the bundle's `headers.json` policy (VT-8) instead of
   * with no response headers.
   */
  readonly verifyPolicy: boolean;
};

type VerifyFixtures = {
  readonly fakeVerifyApi: FakeVerifyApi;
  /** The page, its rewrite, and its configuration. */
  readonly verifyPage: {
    /** Opens the page at `roundId`'s URL, or the start page without one. */
    readonly open: (page: Page, roundId?: string) => Promise<void>;
  };
};

/**
 * The suite's `test` with the fake verify API. `fakeVerifyApi` serves only the
 * API; `verifyPage` also serves the page and its configuration.
 */
export const test = base.extend<VerifyOptions & VerifyFixtures>({
  verifyApiBaseUrl: [`${WRAPPER_ORIGIN}/verify/v1`, { option: true }],
  verifyRounds: ["canned", { option: true }],
  verifyPolicy: [false, { option: true }],

  fakeVerifyApi: async (
    { context, hermetic: _guard, verifyApiBaseUrl },
    use,
  ) => {
    const fake = createFakeVerifyApi({ baseUrl: verifyApiBaseUrl });
    await fake.install(context);
    await use(fake);
    expect(fake.unexpected(), "calls the fake verify API did not know").toEqual(
      [],
    );
  },

  verifyPage: async (
    {
      context,
      fakeVerifyApi: _api,
      playApiBaseUrl,
      verifyApiBaseUrl,
      verifyRounds,
      verifyPolicy,
    },
    use,
  ) => {
    await serveEnvironmentConfig(
      context,
      verifyEnvironmentConfig(
        playApiBaseUrl,
        verifyApiBaseUrl,
        pinsFor(verifyRounds),
      ),
    );
    await serveVerifyPage(
      context,
      verifyPolicy ? verifyPolicyHeaders(verifyApiBaseUrl) : undefined,
    );
    await use({
      open: async (page, roundId) => {
        await page.goto(verifyUrl(roundId));
      },
    });
  },
});

/** Opens every closed check, so what it compared can be seen (V-30). */
export const openEveryCheck = async (page: Page): Promise<void> => {
  const closed = page.locator('button[aria-expanded="false"]');
  await closed.evaluateAll(buttons => {
    for (const button of buttons) button.dispatchEvent(new MouseEvent("click"));
  });
  await expect(closed).toHaveCount(0);
};

export { expect };
