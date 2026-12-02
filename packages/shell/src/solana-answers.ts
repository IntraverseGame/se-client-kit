// The Solana reads' readers of untrusted JSON-RPC results (W-26b, W-78;
// RFC-007 section 3): a genesis hash, a final slot, and a block's blockhash.
// Anything that is not exactly one is no answer. The tip check compares
// genesis hashes as strings; only the signed start's slot read decodes base58,
// a blockhash into its `bytes32` (base58.ts).

import type { Bytes32 } from "@intraverse/se-client-signing";

import { base58Bytes32 } from "./base58.ts";

// The base58 alphabet (Bitcoin's 58 characters), 32 to 44 of them: the
// lengths of the base58 text of any 32 bytes.
const BASE58_ALPHABET = /^[1-9A-HJ-NP-Za-km-z]+$/u;
const MIN_HASH_LENGTH = 32;
const MAX_HASH_LENGTH = 44;

// Reads a genesis hash from an untrusted `result`: a string of 32 to 44
// characters of the base58 alphabet, kept as it is. Its length is checked
// before its characters, so the work is bounded.
export const readGenesisHash = (value: unknown): string | undefined =>
  typeof value === "string" &&
  value.length >= MIN_HASH_LENGTH &&
  value.length <= MAX_HASH_LENGTH &&
  BASE58_ALPHABET.test(value)
    ? value
    : undefined;

// Reads a final slot from an untrusted `result`: a JSON number that is a
// non-negative safe integer. Anything else (a string, a negative, a fraction,
// a number above 2^53 - 1) is no answer.
export const readSlot = (value: unknown): bigint | undefined =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0
    ? BigInt(value)
    : undefined;

// Reads the blockhash of a `getBlock` result: an object whose `blockhash` is
// the base58 text of exactly 32 bytes, as `0x` and lowercase hex. A null result
// (no block) or anything else is no answer.
export const readBlockhash = (value: unknown): Bytes32 | undefined =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? base58Bytes32((value as { readonly blockhash?: unknown }).blockhash)
    : undefined;
