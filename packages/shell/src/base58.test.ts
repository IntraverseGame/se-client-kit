// The signed start's base58 reads (W-78, W-79): a blockhash and the pinned
// cluster's genesis hash as `bytes32`, from the verify page's table of the
// same values (RFC-007 section 5), and the refusals.

import { describe, expect, it } from "vitest";

import { base58Bytes32 } from "./base58.ts";

const ACCEPTED: readonly (readonly [string, string])[] = [
  [
    "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d",
    "45296998a6f8e2a784db5d9f95e18fc23f70441a1039446801089879b08c7ef0",
  ],
  [
    "4uhcVJyU9pJkvQyS88uRDiswHXSCkY3zQawwpjk2NsNY",
    "3a132ece10305ec1830725502fa2b7e7eb8157e9123d4c1f654a71787161dc21",
  ],
  // 32 `1`s: 32 zero bytes.
  ["1".repeat(32), "00".repeat(32)],
  ["11111111111111111111111111111112", `${"00".repeat(31)}01`],
  // 44 characters, the longest form: the largest 32-byte value.
  ["JEKNVnkbo3jma5nREBBJCDoXFVeKkD56V3xKrvRmWxFG", "ff".repeat(32)],
];

describe("base58Bytes32", () => {
  it.each(ACCEPTED)("decodes %s", (text, hex) => {
    expect(base58Bytes32(text)).toBe(`0x${hex}`);
  });

  it.each([
    [
      "44 characters of 33 bytes",
      "JEKNVnkbo3jma5nREBBJCDoXFVeKkD56V3xKrvRmWxFH",
    ],
    [
      "45 characters, a zero byte before 32",
      "15eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d",
    ],
    ["a lone non-ASCII character", "é"],
    ["a non-ASCII character in a hash", `${"1".repeat(31)}€`],
    ["31 bytes", "4uQeVj5tqViQh7yWWGStvkEG1Zmhx6uasJtWCJziofL"],
    ["a character outside the alphabet", `0${"1".repeat(31)}`],
    ["31 characters", "1".repeat(31)],
    ["not a string", 42],
  ])("refuses %s", (_, text) => {
    expect(base58Bytes32(text)).toBeUndefined();
  });
});
