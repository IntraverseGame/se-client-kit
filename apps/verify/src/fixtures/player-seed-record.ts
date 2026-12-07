// Test-only. The opening record's encoding, and the book commitment rebuilt
// over the page's own table.

import {
  type Domain,
  keccak256,
  roundCommitmentDigest,
} from "@intraverse/se-client-signing";

import { bytesFromHash, hashFromBytes } from "../hex.ts";
import { asRecord } from "./verify-body.ts";

type Json = Record<string, unknown>;
const rec = (value: unknown): Json => asRecord(value);
const hexOf = (obj: Json, key: string): string => String(obj[key]);

const word = (value: string | bigint | number): string =>
  typeof value === "string"
    ? value.replace(/^0x/u, "").toLowerCase().padStart(64, "0")
    : value.toString(16).padStart(64, "0");

/** The record `abi.encode(NewRound)` (config) or `NewDrawRound` (book). */
export const encodeRecord = (record: Json, book: boolean): string => {
  const head = [
    word(hexOf(record, "roundId")),
    word(hexOf(record, "playerRef")),
    word(hexOf(record, "currency")),
    word(BigInt(hexOf(record, "betAmount"))),
    word(Number(record["gameId"])),
    word(Number(record["gameVersion"])),
    word(Number(record["circuitVersion"])),
    word(hexOf(record, "roundSecretHash")),
  ];
  if (!book) {
    return `0x${[...head, word(hexOf(record, "randomnessTarget")), word(hexOf(record, "actionKey")), word(hexOf(record, "payoutTermsHash"))].join("")}`;
  }
  const target = rec(record["randomnessTarget"]);
  const pkg = rec(record["package"]);
  return `0x${[
    ...head,
    word(hexOf(target, "source")),
    word(BigInt(hexOf(target, "chainId"))),
    word(BigInt(hexOf(target, "blockNumber"))),
    word(hexOf(pkg, "packageHash")),
    word(hexOf(pkg, "merkleRoot")),
    word(BigInt(hexOf(pkg, "entryCount"))),
    word(BigInt(hexOf(pkg, "totalWeight"))),
    word(Number(pkg["drawAlgorithmVersion"])),
  ].join("")}`;
};

/**
 * The page's own table's commitments (`BOOK_TABLE`), as `tableCommitment` gives
 * them.
 */
const BOOK_TABLE_ROOT =
  "0x9f2185384ba3bd8c93ebda7fc2b2a6aedc84c2f41399d65bb0b312ce27e7f850";
const BOOK_TABLE_ENTRIES = 3;
const BOOK_TABLE_WEIGHT = "1000000";

/**
 * The vendored book commitment over the page's own table: the record's package
 * words are the table's commitments, so `recordHash`, the digest and the
 * signature are rebuilt (by the runtime key, under the draw registry domain).
 */
export const rebuiltBook = (
  vector: Json,
  domain: Domain,
  sign: (digest: `0x${string}`) => string,
): Json => {
  const record = rec(vector["record"]);
  const next: Json = {
    ...record,
    package: {
      ...rec(record["package"]),
      merkleRoot: BOOK_TABLE_ROOT,
      entryCount: BOOK_TABLE_ENTRIES,
      totalWeight: BOOK_TABLE_WEIGHT,
    },
  };
  const message = {
    ...rec(vector["message"]),
    recordHash: hashFromBytes(
      keccak256(bytesFromHash(encodeRecord(next, true)) as Uint8Array),
    ),
  };
  const digest = roundCommitmentDigest(domain, message as never);
  return {
    ...vector,
    record: next,
    message,
    digest,
    signature: sign(digest),
  };
};
