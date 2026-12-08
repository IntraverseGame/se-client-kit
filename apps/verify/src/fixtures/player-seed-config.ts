// Test-only. The page configuration of the `player-seed` round tests.

import type { VerifyConfig } from "../environment-config.ts";
import { accepted, environmentDocument } from "./environment.ts";
import {
  CONFIG_REGISTRY,
  DRAW_REGISTRY,
  ENGINE_SIGNER,
  RECORD_URL,
} from "./player-seed-case.ts";

/** The configuration document pinning the vendored domains and signer. */
export const seedDocument = (
  overrides: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(
      environmentDocument({
        runtimeSigner: ENGINE_SIGNER,
        registryDomain: {
          chainId: 31337,
          verifyingContract: CONFIG_REGISTRY,
        },
        drawRegistryDomain: {
          chainId: 31337,
          verifyingContract: DRAW_REGISTRY,
        },
        recordEndpoint: { url: RECORD_URL, chainId: 31337 },
        ...overrides,
      }),
    ).filter(([, value]) => value !== undefined),
  );

/** The page's configuration pinning the vendored domains and signer. */
export const seedConfig = (
  overrides: Readonly<Record<string, unknown>> = {},
): VerifyConfig => accepted(seedDocument(overrides));
