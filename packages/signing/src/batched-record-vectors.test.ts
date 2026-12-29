// The backend's `record-statement/v1` and `batch-head/v1` vectors, replayed: the
// type and its hash, the domain separator, the struct hash, the digest, and the
// signature; and every negative case refused as it says.

import {
  batchHeadVectors,
  recordStatementVectors,
} from "@intraverse/se-client-contracts/testing";
import { describe, expect, it } from "vitest";

import {
  hashBatchHead,
  hashRecordStatement,
  recoverBatchHead,
  recoverRecordStatement,
} from "./batched-record.ts";
import {
  encodeType,
  type StructType,
  typedDataDigest,
  typeHash,
} from "./eip712.ts";
import { domainOf, list, messageOf } from "./fixtures/seeded-vectors.ts";
import { hex, integer, type Json, record, text } from "./fixtures/vectors.ts";
import { domainSeparator, type Domain } from "./messages.ts";
import { recoverAddress } from "./signature.ts";
import { BATCH_HEAD, RECORD_STATEMENT } from "./types.ts";

type Replay = {
  readonly file: Json;
  readonly type: StructType;
  readonly hash: (message: Json) => `0x${string}`;
  readonly recover: (domain: Domain, message: Json, s: string) => string;
};

const statementOf = (m: Json) => ({
  version: integer(m, "version", "record-statement/v1"),
  kind: integer(m, "kind", "record-statement/v1"),
  roundId: hex(m, "roundId", "record-statement/v1"),
  evidence: hex(m, "evidence", "record-statement/v1"),
});
const headOf = (m: Json) => ({
  seq: BigInt(text(m, "seq", "batch-head/v1")),
  root: hex(m, "root", "batch-head/v1"),
  leafCount: integer(m, "leafCount", "batch-head/v1"),
  prevHead: hex(m, "prevHead", "batch-head/v1"),
  closedAt: BigInt(text(m, "closedAt", "batch-head/v1")),
});

const SETS: readonly (readonly [string, Replay])[] = [
  [
    "record-statement/v1",
    {
      file: record(recordStatementVectors.v1["vectors"], "record-statement/v1"),
      type: RECORD_STATEMENT,
      hash: m => hashRecordStatement(statementOf(m)),
      recover: (domain, m, s) =>
        recoverRecordStatement(domain, statementOf(m), s),
    },
  ],
  [
    "batch-head/v1",
    {
      file: record(batchHeadVectors.v1["vectors"], "batch-head/v1"),
      type: BATCH_HEAD,
      hash: m => hashBatchHead(headOf(m)),
      recover: (domain, m, s) => recoverBatchHead(domain, headOf(m), s),
    },
  ],
];

describe.each(SETS)("%s", (where, { file, type, hash, recover }) => {
  const signer = hex(file, "signer", where);
  const positive = list(file, "positive", where);
  const negative = list(file, "negative", where);
  const named = (entries: readonly Json[], key?: string) =>
    entries
      .filter(entry => key === undefined || key in entry)
      .map(entry => [text(entry, "name", where), entry] as const);

  it("has the kit's type and type hash", () => {
    expect(encodeType(type)).toBe(text(file, "encodeType", where));
    expect(typeHash(type)).toBe(text(file, "typeHash", where));
    expect(positive.length).toBeGreaterThan(0);
  });

  it.each(named([...positive, ...negative]))("hashes %s", (_, entry) => {
    const separator = domainSeparator(domainOf(entry, where));
    const struct = hash(messageOf(entry, where));
    expect(separator).toBe(hex(entry, "domainSeparator", where));
    expect(struct).toBe(hex(entry, "structHash", where));
    expect(typedDataDigest(separator, struct)).toBe(
      hex(entry, "digest", where),
    );
  });

  it.each(named(positive))("recovers %s to the signer", (_, entry) => {
    expect(
      recover(
        domainOf(entry, where),
        messageOf(entry, where),
        hex(entry, "signature", where),
      ),
    ).toBe(signer);
  });

  it.each(named(negative, "signedBy"))("refuses %s", (_, entry) => {
    const by = recover(
      domainOf(entry, where),
      messageOf(entry, where),
      hex(entry, "signature", where),
    );
    expect(by).toBe(text(entry, "signedBy", where));
    expect(by).not.toBe(signer);
  });

  it.each(named(negative, "correctDigest"))(
    "recovers %s to no signer under the right digest",
    (_, entry) => {
      const digest = hex(entry, "correctDigest", where);
      const signature = hex(entry, "signature", where);
      expect(recoverAddress(digest, signature)).not.toBe(signer);
    },
  );
});
