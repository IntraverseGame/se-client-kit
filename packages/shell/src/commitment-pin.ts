// What a commitment is checked against (W-84, ADR-021), from the pinned
// configuration alone: the signer and the EIP-712 domain it signs under, for a
// real round or a demo round.

import type { Address, Domain } from "@intraverse/se-client-signing";

import {
  REGISTRY_DOMAIN_NAME,
  REGISTRY_DOMAIN_VERSION,
} from "./round-types.ts";
import type { GameKind } from "./seeded-checks.ts";
import type { SessionConfig } from "./session-config.ts";

/** The registry domain the round is recorded in, pinned in the configuration. */
export const pinnedDomain = (
  config: SessionConfig,
  kind: GameKind,
): Domain | undefined => {
  const pins =
    kind === "book" ? config.drawRegistryDomain : config.registryDomain;
  return pins === undefined
    ? undefined
    : Object.freeze({
        name: REGISTRY_DOMAIN_NAME,
        version: REGISTRY_DOMAIN_VERSION,
        chainId: pins.chainId,
        verifyingContract: pins.verifyingContract,
      });
};

/**
 * The demo domain's chain id: ASCII "DEMO" (ADR-076), a chain no registry is
 * on.
 */
export const DEMO_CHAIN_ID = 0x44454d4fn;

/**
 * What a commitment is checked against: the signer and the domain it signs
 * under. A real round: the engine key and the registry domain the game kind
 * pins. A demo round: the demo key and the domain derived from it (the demo
 * chain id, the demo key as the contract); `undefined` with no `demoSigner`, so
 * a demo round fails closed.
 */
export type CommitmentPin = {
  readonly signer: Address;
  readonly domain: Domain;
};

export const commitmentPin = (
  config: SessionConfig,
  kind: GameKind,
  mode: "real" | "demo",
): CommitmentPin | undefined => {
  if (mode === "demo") {
    const signer = config.demoSigner;
    return signer === undefined
      ? undefined
      : {
          signer,
          domain: Object.freeze({
            name: REGISTRY_DOMAIN_NAME,
            version: REGISTRY_DOMAIN_VERSION,
            chainId: DEMO_CHAIN_ID,
            verifyingContract: signer,
          }),
        };
  }
  const domain = pinnedDomain(config, kind);
  return domain === undefined
    ? undefined
    : { signer: config.runtimeSigner, domain };
};
