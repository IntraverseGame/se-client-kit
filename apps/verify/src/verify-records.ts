// The verify API's `playerSeed.records` and its record incidents (V-46 to
// V-49), read by the closed readers of `verify-readers.ts`. The field objects
// are exported so `tools/verify-api-fields.test.ts` can hold them to the
// document. Pure.

import type { VerifyApiComponents } from "@intraverse/se-client-contracts";

import type {
  RecordIncidentEvidence,
  RecordsEvidence,
} from "./round-evidence-records.ts";
import { payoutOf } from "./verify-amount.ts";
import {
  Bad,
  bool,
  dateTime,
  int,
  list,
  member,
  nested,
  optional,
  PATTERN,
  type Read,
  shape,
  text,
} from "./verify-readers.ts";

type Wire = VerifyApiComponents["schemas"];

/** One statement and one proof of each kind. */
export const MAX_RECORDS = 4;
/** A batch holds at most 2^14 records. */
export const MAX_PATH = 14;
const UINT32_MAX = 0xffff_ffff;

const hash = (v: unknown): Read<string> => text(v, PATTERN.hex32);
const signature = (v: unknown): Read<string> => text(v, PATTERN.signature);
const seq = (v: unknown): Read<number> => int(v, 1);
const kind = member<Wire["RecordKind"]>([
  "created",
  "ready",
  "closed",
  "canceled",
]);

export const RECORD_STATEMENT_FIELDS = { kind, evidence: hash, signature };
export const RECORD_LOG_FIELDS = {
  chainId: (v: unknown) => int(v, 1),
  verifyingContract: (v: unknown) => text(v, PATTERN.address),
};
export const BATCH_HEAD_FIELDS = {
  seq,
  root: hash,
  leafCount: (v: unknown) => int(v, 1, UINT32_MAX),
  prevHead: hash,
  closedAt: (v: unknown) => int(v, 0),
  signature,
};
export const RECORD_PROOF_FIELDS = {
  kind,
  log: nested(s => shape(s, RECORD_LOG_FIELDS)),
  seq,
  root: hash,
  leafIndex: (v: unknown) => int(v, 0, UINT32_MAX),
  path: list(hash, MAX_PATH),
  head: nested(s => shape(s, BATCH_HEAD_FIELDS)),
  rootTransaction: (v: unknown) => optional(v, hash),
};
export const CLOSED_RECORD_FIELDS = {
  payout: payoutOf,
  expired: (v: unknown) => optional(v, bool),
  resultHash: hash,
  lastActionHash: (v: unknown) => optional(v, hash),
};
export const RECORDS_FIELDS = {
  form: member<Wire["RecordForm"]>(["per_round", "batched"]),
  statements: list(
    nested(s => shape(s, RECORD_STATEMENT_FIELDS)),
    MAX_RECORDS,
  ),
  proofs: list(
    nested(s => shape(s, RECORD_PROOF_FIELDS)),
    MAX_RECORDS,
  ),
  close: (v: unknown) =>
    optional(
      v,
      nested(s => shape(s, CLOSED_RECORD_FIELDS)),
    ),
  seedHash: (v: unknown) => optional(v, hash),
  endedAt: (v: unknown) => optional(v, dateTime),
};
export const records = nested((s): Read<RecordsEvidence> =>
  shape(s, RECORDS_FIELDS),
);

export const RECORD_INCIDENT_FIELDS = {
  kind: member<Wire["RecordIncident"]["kind"]>(["chain", "pipeline"]),
  declaredAt: dateTime,
  endsAt: dateTime,
};
export const recordIncident = nested((s): Read<RecordIncidentEvidence> => {
  const read = shape(s, RECORD_INCIDENT_FIELDS);
  return read === Bad || read.endsAt < read.declaredAt ? Bad : read;
});
