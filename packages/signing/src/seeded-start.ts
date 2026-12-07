// The player-seed rule set's three signed messages (RFC-009, W-84, W-86): the
// engine's `RoundCommitment` and `StartReceipt`, and the `PlayerSeedStart` the
// session's action key signs, all under the draw or config registry's domain,
// which the caller passes in. Pinned by the `round-commitment/v1` vectors and
// the `player-start/v2` vectors and receipt vectors.

import {
  hashStruct,
  typedDataDigest,
  type UintValue,
  uintValue,
} from "./eip712.ts";
import { SigningError } from "./errors.ts";
import {
  type Address,
  type Bytes32,
  decodeHex,
  type Hex,
  sameHex,
} from "./hex.ts";
import { hashReady, type Domain, domainSeparator } from "./messages.ts";
import { recoverAddress } from "./signature.ts";
import type { SignedPlayerStart } from "./signed-start.ts";
import type { Signer } from "./signer.ts";
import { PLAYER_SEED_START, ROUND_COMMITMENT, START_RECEIPT } from "./types.ts";

/** `RoundCommitment(...)`, as the engine signs it (the Snapshot's commitment). */
export type RoundCommitment = {
  readonly round: Bytes32;
  /** The hash of the record that opens the round on chain. */
  readonly recordHash: Bytes32;
  /** `H(s)`. */
  readonly secretHash: Bytes32;
  readonly playerSeedHash: Bytes32;
  readonly actionKey: Address;
  readonly currency: Bytes32;
  /** `uint128` base units, as a `bigint` or a decimal string. */
  readonly stake: UintValue;
  readonly gameId: number;
  readonly gameVersion: number;
  readonly termsHash: Bytes32;
  /** Whole unix seconds, a `uint64`. */
  readonly startDeadline: UintValue;
};

/**
 * `PlayerSeedStart(bytes32 round,bytes32 commitment,bytes32 fresh,bytes
 * typed)`.
 */
export type PlayerSeedStart = {
  readonly round: Bytes32;
  /** The `RoundCommitment`'s digest. */
  readonly commitment: Bytes32;
  readonly fresh: Bytes32;
  /** At most 64 bytes of hex; `0x` when nothing was typed. */
  readonly typed: Hex;
};

/** The receipt's results: accepted, late, seed mismatch, second start, not open. */
export const START_RESULTS = [1, 2, 3, 4, 5] as const;
export type StartResult = (typeof START_RESULTS)[number];

/**
 * `StartReceipt(bytes32 round,bytes32 start,bytes32 standing,uint8
 * result,uint64 receivedAt)`.
 */
export type StartReceipt = {
  readonly round: Bytes32;
  /** The digest of the start this answers. */
  readonly start: Bytes32;
  /** The digest of the start that stands; zero when none. */
  readonly standing: Bytes32;
  readonly result: StartResult;
  readonly receivedAt: UintValue;
};

const ADDRESS_BYTES = 20;

const notObject = (value: unknown): boolean =>
  typeof value !== "object" || value === null;

const digestOf = (
  domain: Domain,
  struct: Parameters<typeof hashStruct>[0],
  message: Readonly<Record<string, unknown>>,
): Bytes32 =>
  typedDataDigest(domainSeparator(domain), hashStruct(struct, message));

const signedBy = (
  digest: Bytes32,
  signature: unknown,
  signer: Address,
): boolean => {
  decodeHex(signer, ADDRESS_BYTES);
  return sameHex(recoverAddress(digest, signature), signer);
};

/** The commitment's EIP-712 digest, which a `PlayerSeedStart` names. */
export const roundCommitmentDigest = (
  domain: Domain,
  commitment: RoundCommitment,
): Bytes32 => {
  if (notObject(commitment)) throw new SigningError("invalid-input");
  return digestOf(domain, ROUND_COMMITMENT, commitment);
};

/**
 * Whether `signature` is `signer`'s `RoundCommitment` over `commitment` under
 * `domain`. False when a canonical signature recovers to another address; a
 * field outside its type or a signature `recoverAddress` refuses throws its
 * `SigningError`.
 */
export const verifyRoundCommitment = (
  domain: Domain,
  commitment: RoundCommitment,
  signature: unknown,
  signer: Address,
): boolean =>
  signedBy(roundCommitmentDigest(domain, commitment), signature, signer);

/** What the player asked for, and what the pinned configuration says. */
export type CommitmentExpectation = {
  /** The engine's pinned key. */
  readonly signer: Address;
  readonly round: Bytes32;
  readonly stake: UintValue;
  readonly currency: Bytes32;
  readonly gameId: number;
  readonly gameVersion: number;
  /** This session's action key. */
  readonly actionKey: Address;
  /** The hash the bet carried. */
  readonly playerSeedHash: Bytes32;
  /**
   * The terms the caller verified (a book game's package hash); checked only
   * when given.
   */
  readonly termsHash?: Bytes32;
};

export type CommitmentRefusal =
  | "signature"
  | "round"
  | "stake"
  | "currency"
  | "game-id"
  | "game-version"
  | "action-key"
  | "player-seed-hash"
  | "terms-hash"
  | "secret-hash-equals-player-seed-hash";

/**
 * The first reason a commitment is refused (W-84), or `undefined`: the
 * signature is not the pinned engine key's under `domain`; a field differs from
 * what was asked; or `H(s)` equals the hash of the player's seed. The start
 * deadline is the caller's, against its clock. A malformed field or signature
 * throws `SigningError`.
 */
export const checkRoundCommitment = (
  domain: Domain,
  commitment: RoundCommitment,
  signature: unknown,
  expected: CommitmentExpectation,
): CommitmentRefusal | undefined => {
  if (!verifyRoundCommitment(domain, commitment, signature, expected.signer)) {
    return "signature";
  }
  if (!sameHex(commitment.round, expected.round)) return "round";
  if (uintValue(commitment.stake, 128) !== uintValue(expected.stake, 128)) {
    return "stake";
  }
  if (!sameHex(commitment.currency, expected.currency)) return "currency";
  if (commitment.gameId !== expected.gameId) return "game-id";
  if (commitment.gameVersion !== expected.gameVersion) return "game-version";
  if (!sameHex(commitment.actionKey, expected.actionKey)) return "action-key";
  if (!sameHex(commitment.playerSeedHash, expected.playerSeedHash)) {
    return "player-seed-hash";
  }
  if (
    expected.termsHash !== undefined &&
    !sameHex(commitment.termsHash, expected.termsHash)
  ) {
    return "terms-hash";
  }
  if (sameHex(commitment.secretHash, commitment.playerSeedHash)) {
    return "secret-hash-equals-player-seed-hash";
  }
  return undefined;
};

/**
 * `hashStruct(PlayerSeedStart)`; a `typed` of more than 64 bytes is refused
 * with `invalid-input`.
 */
export const hashPlayerSeedStart = (start: PlayerSeedStart): Bytes32 => {
  if (notObject(start)) throw new SigningError("invalid-input");
  return hashStruct(PLAYER_SEED_START, start);
};

/** The start's digest, the value the action key signs and a receipt names. */
export const playerSeedStartDigest = (
  domain: Domain,
  start: PlayerSeedStart,
): Bytes32 =>
  typedDataDigest(domainSeparator(domain), hashPlayerSeedStart(start));

/** Sign a `PlayerSeedStart` with a signer's `sign` (the session's action key). */
export const signPlayerSeedStart = (
  domain: Domain,
  start: PlayerSeedStart,
  sign: Signer["sign"],
): SignedPlayerStart => {
  const startHash = playerSeedStartDigest(domain, start);
  return { startHash, signature: sign(startHash) };
};

/** The address (EIP-55) a `PlayerSeedStart`'s signature recovers to, strictly. */
export const recoverPlayerSeedStart = (
  domain: Domain,
  start: PlayerSeedStart,
  signature: unknown,
): Address => recoverAddress(playerSeedStartDigest(domain, start), signature);

/** Whether `signature` is `actionKey`'s `PlayerSeedStart` over `start`. */
export const verifyPlayerSeedStart = (
  domain: Domain,
  start: PlayerSeedStart,
  signature: unknown,
  actionKey: Address,
): boolean =>
  signedBy(playerSeedStartDigest(domain, start), signature, actionKey);

/**
 * `hashStruct(StartReceipt)`; a `result` outside 1 to 5 is refused with
 * `invalid-input`.
 */
export const hashStartReceipt = (receipt: StartReceipt): Bytes32 => {
  if (
    notObject(receipt) ||
    !(START_RESULTS as readonly unknown[]).includes(receipt.result)
  ) {
    throw new SigningError("invalid-input");
  }
  return hashStruct(START_RECEIPT, receipt);
};

/**
 * Whether `signature` is `signer`'s (the engine's) `StartReceipt` over
 * `receipt`. The caller compares `receipt.start` with its own
 * `playerSeedStartDigest`. Refuses as `verifyRoundCommitment` does.
 */
export const verifyStartReceipt = (
  domain: Domain,
  receipt: StartReceipt,
  signature: unknown,
  signer: Address,
): boolean =>
  signedBy(
    typedDataDigest(domainSeparator(domain), hashStartReceipt(receipt)),
    signature,
    signer,
  );

/**
 * A config round's `T_0`, the hash its first signed move links to (W-86):
 * `created` is the commitment's `recordHash`, `seedHash` the Snapshot's.
 */
export const configTranscriptRoot = (
  recordHash: Bytes32,
  seedHash: Bytes32,
): Bytes32 => hashReady({ created: recordHash, seedHash });
