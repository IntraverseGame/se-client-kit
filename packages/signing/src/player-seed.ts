// The player-seed rule set's hashes (RFC-009, W-83, W-84), each with the
// backend's published tag and layout, replayed against the kernel's
// `round-seed` vectors and the `player-start/v2` vectors:
//
//   p              = fresh, or SHA-256(mixTag ‖ len ‖ typed ‖ fresh)
//   playerSeedHash = SHA-256(hashTag ‖ p)
//   round seed     = SHA-256(seedTag ‖ roundId ‖ s ‖ p)
//
// Each tag is its ASCII bytes with no separator; `len` is one byte; `typed` is
// taken as given, with no normalization. `H(s)` (the commitment's `secretHash`)
// is untagged SHA-256 of `s`, so the tagged hash of the player's seed never
// equals it for the same 32 bytes.

import { concatBytes, utf8ToBytes } from "@noble/hashes/utils.js";

import { SigningError } from "./errors.ts";
import {
  type Bytes32,
  decodeHex,
  decodeHexUpTo,
  encodeHex,
  type Hex,
} from "./hex.ts";
import { sha256 } from "./sha256.ts";

const MIX_TAG = utf8ToBytes("RFC024/player-seed-mix/v1");
const HASH_TAG = utf8ToBytes("RFC024/player-seed-hash/v1");
const SEED_TAG = utf8ToBytes("RFC024/round-seed/v1");

const WORD = 32;

/** The most bytes of a seed the player may type. */
export const MAX_TYPED_BYTES = 64;

/**
 * The `0x` hex of a typed seed's UTF-8 bytes, the `typed` of a
 * `PlayerSeedStart`. Empty text is `0x`; more than 64 bytes, or a lone
 * surrogate, is refused with `invalid-input`.
 */
export const typedSeedHex = (text: string): Hex => {
  if (typeof text !== "string" || /\p{Cs}/u.test(text)) {
    throw new SigningError("invalid-input");
  }
  const bytes = utf8ToBytes(text);
  if (bytes.length > MAX_TYPED_BYTES) throw new SigningError("invalid-input");
  return encodeHex(bytes);
};

/**
 * The player's seed `p`: `fresh` itself when nothing was typed (`typed` is
 * `0x`), else the tagged mix of the typed bytes and `fresh`. `fresh` is 32
 * bytes of hex; `typed` is at most 64 bytes of hex.
 */
export const mixPlayerSeed = (fresh: Bytes32, typed: Hex): Bytes32 => {
  const freshBytes = decodeHex(fresh, WORD);
  const typedBytes = decodeHexUpTo(typed, MAX_TYPED_BYTES);
  if (typedBytes.length === 0) return encodeHex(freshBytes);
  return encodeHex(
    sha256(
      concatBytes(
        MIX_TAG,
        Uint8Array.of(typedBytes.length),
        typedBytes,
        freshBytes,
      ),
    ),
  );
};

/** The hash of the player's seed, the `playerSeedHash` the bet carries. */
export const hashPlayerSeed = (playerSeed: Bytes32): Bytes32 =>
  encodeHex(sha256(concatBytes(HASH_TAG, decodeHex(playerSeed, WORD))));

/** `H(s)`, the round secret's hash: untagged SHA-256 of the 32 bytes. */
export const hashRoundSecret = (secret: Bytes32): Bytes32 =>
  encodeHex(sha256(decodeHex(secret, WORD)));

/** The round seed, from the 32-byte registry round id, `s`, and `p`. */
export const roundSeed = (
  roundId: Bytes32,
  secret: Bytes32,
  playerSeed: Bytes32,
): Bytes32 =>
  encodeHex(
    sha256(
      concatBytes(
        SEED_TAG,
        decodeHex(roundId, WORD),
        decodeHex(secret, WORD),
        decodeHex(playerSeed, WORD),
      ),
    ),
  );

/** The registry's `seedHash`: SHA-256 of the round seed. */
export const hashRoundSeed = (seed: Bytes32): Bytes32 =>
  encodeHex(sha256(decodeHex(seed, WORD)));
