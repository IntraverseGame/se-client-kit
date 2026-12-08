// Test-only: the engine's runtime key and the configuration that pins it. The
// key is drawn at run time from a seeded source, never written down, and the
// configuration pins its address; the draw registry domain is synthetic.

import {
  createSigner,
  type Domain,
  type Signer,
} from "@intraverse/se-client-signing";

import type { SessionConfig } from "../session-config.ts";
import { recordingRandom } from "./seeded.ts";
import { accepted, configDocument } from "./session-config.ts";

/** The engine's runtime key: the configuration's `runtimeSigner`. */
export const runtime: Signer = createSigner({ random: recordingRandom(7) });

export const DRAW = {
  chainId: 84_532,
  verifyingContract: "0xc3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3",
} as const;

export const drawDomain: Domain = {
  name: "SuperEngine",
  version: "1",
  chainId: BigInt(DRAW.chainId),
  verifyingContract: DRAW.verifyingContract,
};

/** The bet every test starts. */
export const BET: { readonly value: string; readonly unit: string } = {
  value: "100",
  unit: "EUR",
};

/** A production configuration pinning the runtime key and the draw domain. */
export const signedStartConfig = (
  overrides: Readonly<Record<string, unknown>> = {},
): SessionConfig =>
  accepted(
    // An override of `undefined` leaves the field out.
    Object.fromEntries(
      Object.entries(
        configDocument({
          runtimeSigner: runtime.address,
          drawRegistryDomain: DRAW,
          ...overrides,
        }),
      ).filter(([, value]) => value !== undefined),
    ),
  );
