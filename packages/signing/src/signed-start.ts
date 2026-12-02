// The signed start of a book round (RFC-008): the `PlayerStart` the session's
// action key signs, and the engine's `StartIssued` and `StartReceived` the
// shell verifies against its runtime signer, all under the operator's draw
// registry domain, which the caller passes in.

import { hashStruct, typedDataDigest, type UintValue } from "./eip712.ts";
import { SigningError } from "./errors.ts";
import { type Address, type Bytes32, decodeHex, sameHex } from "./hex.ts";
import { type Domain, domainSeparator } from "./messages.ts";
import { recoverAddress, type Signature } from "./signature.ts";
import type { Signer } from "./signer.ts";
import { PLAYER_START, START_ISSUED, START_RECEIVED } from "./types.ts";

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

/** `StartIssued(bytes32 round,bytes32 secretHash,uint64 expiresAt)`. */
export type StartIssued = {
  readonly round: Bytes32;
  readonly secretHash: Bytes32;
  /** Whole unix seconds, a `uint64` as a `bigint` or a decimal string. */
  readonly expiresAt: UintValue;
};

/** `StartReceived(bytes32 round,bytes32 startHash)`. */
export type StartReceived = {
  readonly round: Bytes32;
  readonly startHash: Bytes32;
};

const ADDRESS_BYTES = 20;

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

export const startIssuedDigest = (
  domain: Domain,
  issued: StartIssued,
): Bytes32 =>
  typedDataDigest(domainSeparator(domain), hashStruct(START_ISSUED, issued));

export const startReceivedDigest = (
  domain: Domain,
  received: StartReceived,
): Bytes32 =>
  typedDataDigest(
    domainSeparator(domain),
    hashStruct(START_RECEIVED, received),
  );

const signedBy = (
  digest: Bytes32,
  signature: unknown,
  signer: Address,
): boolean => {
  decodeHex(signer, ADDRESS_BYTES);
  return sameHex(recoverAddress(digest, signature), signer);
};

/**
 * Whether `signature` is `signer`'s `StartIssued` over `issued`. False when a
 * canonical signature recovers to another address; a field outside its type, a
 * signer that is not an address, or a signature `recoverAddress` refuses throws
 * its `SigningError`.
 */
export const verifyStartIssued = (
  domain: Domain,
  issued: StartIssued,
  signature: unknown,
  signer: Address,
): boolean => signedBy(startIssuedDigest(domain, issued), signature, signer);

/**
 * Whether `signature` is `signer`'s `StartReceived` over `received`, whose
 * `startHash` is the caller's own `playerStartHash` of the start it sent.
 * Refuses as `verifyStartIssued` does.
 */
export const verifyStartReceived = (
  domain: Domain,
  received: StartReceived,
  signature: unknown,
  signer: Address,
): boolean =>
  signedBy(startReceivedDigest(domain, received), signature, signer);
