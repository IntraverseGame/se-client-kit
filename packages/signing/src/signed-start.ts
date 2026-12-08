// The signed start of a book round under the old rule set (RFC-008): the
// `PlayerStart` the session's action key signed, under the operator's draw
// registry domain, which the caller passes in. The verify page recomputes its
// `startHash` for old rounds.

import { hashStruct, typedDataDigest, type UintValue } from "./eip712.ts";
import { SigningError } from "./errors.ts";
import type { Address, Bytes32 } from "./hex.ts";
import { type Domain, domainSeparator } from "./messages.ts";
import { recoverAddress, type Signature } from "./signature.ts";
import type { Signer } from "./signer.ts";
import { PLAYER_START } from "./types.ts";

/**
 * `PlayerStart(bytes32 round,bytes32 session,bytes32 currency,uint128
 * stake,bytes32 secretHash,bytes32 clientSeed,bytes32 cluster,uint64
 * slot,bytes32 blockhash,uint8 slotSource)`.
 */
export type PlayerStart = {
  readonly round: Bytes32;
  readonly session: Bytes32;
  readonly currency: Bytes32;
  /** `uint128` base units, as a `bigint` or a decimal string; never a `number`. */
  readonly stake: UintValue;
  readonly secretHash: Bytes32;
  readonly clientSeed: Bytes32;
  /** The Solana cluster's genesis hash. */
  readonly cluster: Bytes32;
  /** `uint64`, as a `bigint` or a decimal string. */
  readonly slot: UintValue;
  readonly blockhash: Bytes32;
  /** 1: the kit's own slot read; 2: the engine's fallback slot. */
  readonly slotSource: 1 | 2;
};

/** A signed `PlayerStart`: its `startHash` and the action key's signature. */
export type SignedPlayerStart = {
  /** The start's EIP-712 digest, the hash the engine's receipt names. */
  readonly startHash: Bytes32;
  readonly signature: Signature;
};

/** `hashStruct(PlayerStart)`; a `slotSource` other than 1 or 2 is refused. */
export const hashPlayerStart = (start: PlayerStart): Bytes32 => {
  // A message that is no object is malformed input, not a `TypeError`.
  if (typeof start !== "object" || start === null) {
    throw new SigningError("invalid-input");
  }
  // `uint8` would take 0 to 255; the contract allows only these two.
  if (start.slotSource !== 1 && start.slotSource !== 2) {
    throw new SigningError("invalid-input");
  }
  return hashStruct(PLAYER_START, start);
};

/**
 * The start's `startHash`: its EIP-712 digest `keccak256(0x1901 ‖
 * domainSeparator ‖ hashStruct(PlayerStart))`, the value the action key signs
 * and the engine's `StartReceived` names.
 */
export const playerStartHash = (domain: Domain, start: PlayerStart): Bytes32 =>
  typedDataDigest(domainSeparator(domain), hashPlayerStart(start));

/** Sign a `PlayerStart` with a signer's `sign` (the session's action key). */
export const signPlayerStart = (
  domain: Domain,
  start: PlayerStart,
  sign: Signer["sign"],
): SignedPlayerStart => {
  const startHash = playerStartHash(domain, start);
  return { startHash, signature: sign(startHash) };
};

/** The address (EIP-55) a `PlayerStart`'s signature recovers to, strictly. */
export const recoverPlayerStart = (
  domain: Domain,
  start: PlayerStart,
  signature: unknown,
): Address => recoverAddress(playerStartHash(domain, start), signature);
