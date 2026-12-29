// Test-only. A config round its time limit ended before the first move: served
// as canceled with no payout, closed on record with the bet paid back (V-39,
// V-47).

import {
  type Bytes32,
  domainSeparator,
  hashCloseRoundAuth,
  typedDataDigest,
} from "@intraverse/se-client-signing";

import type { RoundEvidence } from "../round-evidence.ts";
import { keccakWords, recordsOf } from "./batched-records.ts";
import {
  batchedConfigRound,
  configHashes,
  RESULT_HASH,
  ZERO,
} from "./batched-rounds.ts";
import { RUNTIME_KEY, seedCase } from "./player-seed-case.ts";
import { word } from "./record-rpc.ts";

type Json = Record<string, unknown>;

const { domain } = seedCase("config");
const { created, ready, round, seedHash } = configHashes();

/** The bet, in base units. */
export const BET = String(batchedConfigRound().bet?.value);

export type Close = {
  readonly payout: string;
  readonly expired: boolean;
  readonly last: Bytes32;
};
const UNPLAYED: Close = { payout: BET, expired: true, last: ZERO };

export const expiredClosed = (change: Partial<Close> = {}): Bytes32 => {
  const { payout, expired, last } = { ...UNPLAYED, ...change };
  return keccakWords(
    ready,
    word(BigInt(payout)),
    word(expired ? 1 : 0),
    last,
    RESULT_HASH,
  );
};

const closeFields = (change: Partial<Close>): Json => {
  const { payout, expired, last } = { ...UNPLAYED, ...change };
  return {
    payout: { amount: payout, currency: "USD", decimals: 6 },
    expired,
    resultHash: RESULT_HASH,
    lastActionHash: last,
  };
};

export const expiredRecords = (change: Partial<Close> = {}): Json =>
  recordsOf({
    domain,
    round,
    hashes: { created, ready, closed: expiredClosed(change) },
    extra: { seedHash, close: closeFields(change) },
  });

/** The same close as the authorization a registry takes. */
export const expiredAuthorization = (change: Partial<Close> = {}): Json => {
  const { payout, expired, last } = { ...UNPLAYED, ...change };
  const expiry = 1_900_000_000;
  const digest = typedDataDigest(
    domainSeparator(domain),
    hashCloseRoundAuth({
      roundId: round,
      payoutAmount: BigInt(payout),
      expired,
      resultHash: RESULT_HASH,
      lastActionHash: last,
      expiry: BigInt(expiry),
    }),
  );
  return {
    ...closeFields(change),
    expiry,
    signature: RUNTIME_KEY.sign(digest),
  };
};

export const expiredRound = (
  records: unknown = expiredRecords(),
  mutate?: (body: Json) => void,
): RoundEvidence =>
  batchedConfigRound(records, body => {
    Object.assign(body, {
      status: "canceled",
      closeReason: "expired",
      payout: undefined,
      actions: [],
      transcriptHash: undefined,
      recomputed: { kind: "none", steps: [] },
    });
    mutate?.(body);
  });
