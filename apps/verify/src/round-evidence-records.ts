// A round's signed records as the page holds them (`playerSeed.records` and
// `recordIncident` of the verify API document, V-46 to V-48).

import type { PayoutEvidence } from "./round-evidence.ts";

/** The records a round can have, by the engine's kind number. */
export const RECORD_KINDS = {
  created: 1,
  ready: 2,
  closed: 3,
  canceled: 4,
} as const;
export type RecordKind = keyof typeof RECORD_KINDS;

/** The engine's signed `RecordStatement` over one record. */
export type RecordStatementEvidence = {
  readonly kind: RecordKind;
  readonly evidence: string;
  readonly signature: string;
};

/** The engine's signed `BatchHead`. */
export type BatchHeadEvidence = {
  readonly seq: number;
  readonly root: string;
  readonly leafCount: number;
  readonly prevHead: string;
  /** Unix seconds. */
  readonly closedAt: number;
  readonly signature: string;
};

/** A statement's place in a batch: the path from its leaf to the head's root. */
export type RecordProofEvidence = {
  readonly kind: RecordKind;
  readonly log: {
    readonly chainId: number;
    readonly verifyingContract: string;
  };
  readonly seq: number;
  readonly root: string;
  readonly leafIndex: number;
  readonly path: readonly string[];
  readonly head: BatchHeadEvidence;
  readonly rootTransaction?: string | undefined;
};

/** What the `closed` statement of a config round was hashed from. */
export type ConfigCloseEvidence = {
  readonly payout: PayoutEvidence;
  readonly expired: boolean;
  readonly resultHash: string;
  readonly lastActionHash: string;
};

/** `close` as served: a book round's has no time-limit flag and no action. */
export type ClosedRecordEvidence = Pick<
  ConfigCloseEvidence,
  "payout" | "resultHash"
> & {
  readonly expired?: boolean | undefined;
  readonly lastActionHash?: string | undefined;
};

/** The served `close` when it holds all a config round's `closed` hash needs. */
export const configCloseOf = (
  records: RecordsEvidence | undefined,
): ConfigCloseEvidence | undefined => {
  const close = records?.close;
  if (close?.expired === undefined || close.lastActionHash === undefined) {
    return undefined;
  }
  const { payout, expired, resultHash, lastActionHash } = close;
  return { payout, expired, resultHash, lastActionHash };
};

export type RecordsEvidence = {
  readonly form: "per_round" | "batched";
  readonly statements: readonly RecordStatementEvidence[];
  readonly proofs: readonly RecordProofEvidence[];
  readonly close?: ClosedRecordEvidence | undefined;
  readonly seedHash?: string | undefined;
  /** When the round ended: the engine's word, not signed. */
  readonly endedAt?: Date | undefined;
};

/** A delay in writing records that the engine declared: it changes no check. */
export type RecordIncidentEvidence = {
  readonly kind: "chain" | "pipeline";
  readonly declaredAt: Date;
  readonly endsAt: Date;
};
