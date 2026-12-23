// VT-29: the calls and answers of `rootOf` and `gameTerms` (V-47), against
// calldata and return data recorded with Foundry `cast` from the published ABI.

import { describe, expect, it } from "vitest";

import {
  decodeGameTerms,
  decodeRootOf,
  gameTermsCalldata,
  rootOfCalldata,
} from "./root-codec.ts";

const REGISTRY = "0x3333333333333333333333333333333333333333";
const ROOT =
  "0x457865f037880cca5168514d0a8fdf5e3a84c2852ca7836d35df4c949e7b3bf6";
const ROOT_OF_CALL =
  "0xb7d225a60000000000000000000000003333333333333333333333333333333333333333457865f037880cca5168514d0a8fdf5e3a84c2852ca7836d35df4c949e7b3bf6";
const ROOT_OF_ANSWER =
  "0x000000000000000000000000000000000000000000000000000000000000000c000000000000000000000000000000000000000000000000000000006b49d22d00000000000000000000000000000000000000000000000000000000000000030000000000000000000000000000000000000000000000000000000000000001";
const GAME_TERMS_CALL =
  "0xb24f5dd700000000000000000000000000000000000000000000000000000000000000070000000000000000000000000000000000000000000000000000000000000002";

const words = (...values: readonly bigint[]): string =>
  `0x${values.map(v => v.toString(16).padStart(64, "0")).join("")}`;

describe("rootOf", () => {
  it("is encoded as the recorded call", () => {
    expect(rootOfCalldata(REGISTRY, ROOT)).toBe(ROOT_OF_CALL);
  });

  it("decodes the recorded answer", () => {
    expect(decodeRootOf(ROOT_OF_ANSWER)).toEqual({
      seq: 12n,
      postedAt: 1_800_000_045n,
      leafCount: 3n,
      isVoid: true,
    });
  });

  it("reads zeros as a root the contract does not hold", () => {
    expect(decodeRootOf(words(0n, 0n, 0n, 0n))?.seq).toBe(0n);
  });

  it.each([
    ["no text", 1],
    ["no hex", "root"],
    ["a word less", words(1n, 1n, 1n)],
    ["a word more", words(1n, 1n, 1n, 0n, 0n)],
    ["a seq past uint64", words(1n << 64n, 1n, 1n, 0n)],
    ["a time past uint40", words(1n, 1n << 40n, 1n, 0n)],
    ["a leaf count past uint32", words(1n, 1n, 1n << 32n, 0n)],
    ["a flag that is not a bool", words(1n, 1n, 1n, 2n)],
    ["an absent root that is void", words(0n, 0n, 0n, 1n)],
    ["an absent root with leaves", words(0n, 0n, 1n, 0n)],
  ])("is no answer: %s", (_, data) => {
    expect(decodeRootOf(data)).toBeUndefined();
  });
});

describe("gameTerms", () => {
  it("is encoded as the recorded call", () => {
    expect(gameTermsCalldata(7, 2)).toBe(GAME_TERMS_CALL);
  });

  it("decodes one word and nothing else", () => {
    expect(decodeGameTerms(ROOT)).toBe(ROOT);
    for (const data of [undefined, "0x", `${ROOT}00`, words(1n, 1n)]) {
      expect(decodeGameTerms(data)).toBeUndefined();
    }
  });
});
