// The words and the pacing the book kernel code shares (specs/verify-page.md,
// V-19 check 8): ABI words of 32 bytes, big-endian, written into one reused
// buffer, and the yield between blocks of hashing.

import { throwIfAborted } from "./chain-read.ts";

export const WORD = 32;
export const TWO_256 = 1n << 256n;
export const MAX_UINT64 = (1n << 64n) - 1n;

/** Hashes between two yields: about 15 ms of work on a developer machine. */
export const BLOCK = 4096;

/** `bytes32(label)`: the label's bytes, then zero bytes up to 32. */
export const labelWord = (label: string): Uint8Array => {
  const word = new Uint8Array(WORD);
  word.set(new TextEncoder().encode(label));
  return word;
};

/** Writes `uint256(value)` at `offset`; `value` is from 0 to 2^256 - 1. */
export const putUint = (
  target: Uint8Array,
  offset: number,
  value: bigint,
): void => {
  target.fill(0, offset, offset + WORD);
  let rest = value;
  for (let i = offset + WORD - 1; i >= offset && rest > 0n; i -= 1) {
    target[i] = Number(rest & 0xffn);
    rest >>= 8n;
  }
};

export const uintOf = (bytes: Uint8Array): bigint =>
  bytes.reduce((value, byte) => (value << 8n) | BigInt(byte), 0n);

/**
 * Lets the page's event loop run, then stops with an `AbortError` if `signal`
 * aborted meanwhile or before.
 */
export const pause = async (signal: AbortSignal | undefined): Promise<void> => {
  throwIfAborted(signal);
  await new Promise<void>(resolve => {
    setTimeout(resolve, 0);
  });
  throwIfAborted(signal);
};
