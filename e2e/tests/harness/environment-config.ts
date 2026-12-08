// The environment configuration document the Wrapper reads at boot
// (specs/wrapper.md, Configuration). The release bundle is the same for every
// environment and does not hold this document; the SuperEngine side serves it.
// In the suite, the harness serves it, at the Wrapper's origin and the path the
// Wrapper reads, with values that point at the suite's own fake origins.
//
// Every value is public. The addresses are public development values, and
// every host is under the reserved `.test` domain, so nothing can resolve.

import type { BrowserContext } from "@playwright/test";

import { GAME_ORIGIN, WRAPPER_ORIGIN } from "./origins.ts";

/**
 * Where the Wrapper reads the document, relative to its page. PROVISIONAL, as
 * in the spec (TODO(hosting)): it moves when hosting decides the path.
 */
export const ENVIRONMENT_CONFIG_PATH = "/environment-config.json";

/**
 * A valid `preview` document: the fake Play API at `playApiBaseUrl` and one
 * game origin. No page may embed the Wrapper.
 */
export const environmentConfig = (
  playApiBaseUrl: string,
): Readonly<Record<string, unknown>> => ({
  environment: "preview",
  playApiBaseUrl,
  verifyBaseUrl: "https://verify.e2e.test/",
  // The Wrapper's own origin: the verify API is read same-origin (V-3a).
  verifyApiBaseUrl: `${WRAPPER_ORIGIN}/verify/v1`,
  runtimeSigner: "0x5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e",
  registryDomain: {
    chainId: 31_337,
    verifyingContract: "0xd5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5",
  },
  gameOrigins: [GAME_ORIGIN],
  operatorOrigins: [],
});

/**
 * Serves `document` at the Wrapper's configuration path, with `Cache-Control:
 * no-store` like any token-free public document. Registered after the static
 * origin, so it takes that one path.
 */
export const serveEnvironmentConfig = async (
  context: BrowserContext,
  document: Readonly<Record<string, unknown>>,
): Promise<void> => {
  await context.route(`${WRAPPER_ORIGIN}${ENVIRONMENT_CONFIG_PATH}`, route =>
    route.fulfill({
      status: 200,
      headers: {
        "content-type": "application/json",
        "cache-control": "no-store",
      },
      body: JSON.stringify(document),
    }),
  );
};

/** What a round configuration pins: the round's signer and registry domain. */
export type RoundPins = {
  /** The round's backend signer: the configuration's `runtimeSigner`. */
  readonly signer: string;
  readonly domain: {
    readonly chainId: number;
    readonly verifyingContract: string;
  };
};

/** A valid `preview` document that pins `pins`. */
export const roundEnvironmentConfig = (
  playApiBaseUrl: string,
  pins: RoundPins,
): Readonly<Record<string, unknown>> => ({
  ...environmentConfig(playApiBaseUrl),
  runtimeSigner: pins.signer,
  registryDomain: pins.domain,
});
