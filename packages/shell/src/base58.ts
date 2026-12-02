// base58 as Solana writes a 32-byte value (a block's `blockhash`, a cluster's
// genesis hash), decoded for the signed start's `bytes32` fields (W-78, W-79):
// Bitcoin's alphabet, written here because the kit takes no Solana or base58
// library (RFC-007 section 5, ADR-013, ADR-001). The verify page holds its own
// copy; neither imports the other.

import type { Bytes32 } from "@intraverse/se-client-signing";

const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const MIN_LENGTH = 32;
const MAX_LENGTH = 44;
const BYTES = 32;

/**
 * The 32 bytes `text` encodes, as `0x` and 64 lowercase hex digits, or
 * `undefined`, never throwing. Text that is not 32 to 44 characters of the
 * alphabet is refused before any arithmetic; each leading `1` is one zero byte
 * and the rest a base-58 integer; anything that is not exactly 32 bytes is
 * refused.
 */
export const base58Bytes32 = (text: unknown): Bytes32 | undefined => {
  if (
    typeof text !== "string" ||
    text.length < MIN_LENGTH ||
    text.length > MAX_LENGTH ||
    ![...text].every(character => ALPHABET.includes(character))
  ) {
    return undefined;
  }
  let zeros = 0;
  while (zeros < text.length && text[zeros] === "1") zeros += 1;
  let value = 0n;
  for (const character of text.slice(zeros)) {
    value = value * 58n + BigInt(ALPHABET.indexOf(character));
  }
  const digits = value === 0n ? "" : value.toString(16);
  const hex = digits.padStart(digits.length + (digits.length % 2), "0");
  if (zeros + hex.length / 2 !== BYTES) return undefined;
  return `0x${"00".repeat(zeros)}${hex}`;
};
