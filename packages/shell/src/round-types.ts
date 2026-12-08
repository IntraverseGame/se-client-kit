// What the round flows share: what the shell sent in a round's `start`, the
// settled `T_0` a transcript state opens with, and the registry domain's fixed
// name and version.

import type {
  Authorization,
  Transport,
} from "@intraverse/se-client-play-client";
import type { Address, Bytes32 } from "@intraverse/se-client-signing";

import type { ExpectedDelegation } from "./delegation-types.ts";
import type { SessionConfig } from "./session-config.ts";
import type { SigningSession } from "./signing-session.ts";

/** The bet of a `start`, copied from the Snapshot's own `Amount` fields. */
export type Bet = {
  readonly value: string;
  readonly unit: string;
  readonly decimals?: number;
};

/** What the shell sent in the round's `start` (W-22). */
export type StartRequest = {
  /** The action key's address (any case). */
  readonly actionKey: Address;
  /** The `AmountRequest` sent: base units as a decimal string, and its unit. */
  readonly bet: { readonly value: string; readonly unit: string };
  /**
   * The `grantId` the start carried, which makes the round a free bet (the Play
   * API document's `rounds:start`: its `bet` is the grant's stake); absent when
   * it carried none, a round paid from the balance.
   */
  readonly grantId?: string;
  /**
   * The wallet's delegation the start carried as `keyDelegation`, with what the
   * round's evidence must name (W-70); absent when it carried none.
   */
  readonly delegation?: ExpectedDelegation;
};

/** What every round of the session is played over (W-14, W-28). */
export type RoundWire = {
  readonly session: SigningSession;
  readonly transport: Transport;
  /** The play token's `Authorization` value, read once per attempt. */
  readonly authorization: Authorization;
  /** The validated environment configuration (W-84's trust anchor). */
  readonly config: SessionConfig;
};

declare const SETTLED: unique symbol;

/**
 * `T_0` once the round's commitment passed its checks: only the seeded round
 * makes one, so a round's transcript state can be opened only with a settled
 * value (W-22). A plain `Bytes32` does not type-check where it is required.
 */
export type SettledInitial = Bytes32 & { readonly [SETTLED]: true };

/**
 * The registry domain's fixed `name` and `version` (the Snapshot schema's
 * constants; the environment configuration pins only `chainId` and
 * `verifyingContract`, OQ-7). The one place the shell spells them.
 */
export const REGISTRY_DOMAIN_NAME = "SuperEngine";
export const REGISTRY_DOMAIN_VERSION = "1";
