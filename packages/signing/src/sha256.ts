// SHA-256, the hash of the player-seed rule set (`H(s)`, the seed hashes, the
// round seed). Synchronous, from the hash library the package already uses.

import { sha256 as nobleSha256 } from "@noble/hashes/sha2.js";

import { SigningError } from "./errors.ts";
import { isBytes } from "./keccak.ts";

/**
 * SHA-256 of `data`: 32 new bytes. `data` is read, never changed. Anything but
 * a `Uint8Array` is refused with `invalid-input`.
 */
export const sha256 = (data: Uint8Array): Uint8Array => {
  if (!isBytes(data)) throw new SigningError("invalid-input");
  return nobleSha256(data);
};
