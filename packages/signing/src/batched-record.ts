// The two messages of a batched record: the engine's `RecordStatement` over one
// record of a round, and the `BatchHead` over a batch of them, both under the
// round's registry domain, which the caller passes in. Pinned by the
// `record-statement/v1` and `batch-head/v1` vectors.

import { hashStruct, typedDataDigest, type UintValue } from "./eip712.ts";
import { SigningError } from "./errors.ts";
import type { Address, Bytes32 } from "./hex.ts";
import { type Domain, domainSeparator } from "./messages.ts";
import { recoverAddress } from "./signature.ts";
import { BATCH_HEAD, RECORD_STATEMENT } from "./types.ts";

/** `RecordStatement(uint8 version,uint8 kind,bytes32 roundId,bytes32 evidence)`. */
export type RecordStatement = {
  /** The record format's version: 1. */
  readonly version: number;
  /** 1 created, 2 ready, 3 closed, 4 canceled. */
  readonly kind: number;
  readonly roundId: Bytes32;
  readonly evidence: Bytes32;
};

/**
 * `BatchHead(uint64 seq,bytes32 root,uint32 leafCount,bytes32 prevHead,uint64
 * closedAt)`.
 */
export type BatchHead = {
  /** The head's position in its log, from 1. */
  readonly seq: UintValue;
  readonly root: Bytes32;
  readonly leafCount: number;
  /**
   * The previous head's hash: `keccak256(abi.encode(structHash, signer))`, with
   * its `hashBatchHead` and the address that signed it.
   */
  readonly prevHead: Bytes32;
  /** Whole unix seconds. */
  readonly closedAt: UintValue;
};

const notObject = (value: unknown): boolean =>
  typeof value !== "object" || value === null;

/** `hashStruct(RecordStatement)`. */
export const hashRecordStatement = (statement: RecordStatement): Bytes32 => {
  if (notObject(statement)) throw new SigningError("invalid-input");
  return hashStruct(RECORD_STATEMENT, statement);
};

/** `hashStruct(BatchHead)`, what is signed: it is not the head's own hash. */
export const hashBatchHead = (head: BatchHead): Bytes32 => {
  if (notObject(head)) throw new SigningError("invalid-input");
  return hashStruct(BATCH_HEAD, head);
};

/**
 * The address (EIP-55) a `RecordStatement`'s signature recovers to, strictly: a
 * field outside its type or a signature `recoverAddress` refuses throws its
 * `SigningError`. The caller compares it with the domain's pinned signers.
 */
export const recoverRecordStatement = (
  domain: Domain,
  statement: RecordStatement,
  signature: unknown,
): Address =>
  recoverAddress(
    typedDataDigest(domainSeparator(domain), hashRecordStatement(statement)),
    signature,
  );

/** As `recoverRecordStatement`, for a `BatchHead`. */
export const recoverBatchHead = (
  domain: Domain,
  head: BatchHead,
  signature: unknown,
): Address =>
  recoverAddress(
    typedDataDigest(domainSeparator(domain), hashBatchHead(head)),
    signature,
  );
