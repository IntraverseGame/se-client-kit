// VT-29: the leaf of a signed record and its Merkle path (V-47, item 2),
// against the published format's check values.

import { signingVectors } from "@intraverse/se-client-contracts/testing";
import { describe, expect, it } from "vitest";

import { asRecord } from "./fixtures/verify-body.ts";
import { recordLeaf, rootOfPath } from "./record-leaf.ts";

const signing = asRecord(signingVectors);
const ROUND = String(asRecord(signing["newRound"])["roundId"]);
const CREATED = String(signing["created"]);
const READY = String(signing["ready"]);

const CREATED_LEAF =
  "0xf2d2e9c6e9e492f9bb6f95cc55e52a8a069aac629bc65f9a43f0e66104ba5edd";
const READY_LEAF =
  "0x4610aee8d6dc4fca53bde8315d80b9058bc30964f973b84ee196c2ab1389ac34";
const SECOND_PAIR =
  "0x950f6f20541fb2cae435ffdaaea0f834e2fe0e3ebbd294ccb87886c112c81b10";
const ROOT =
  "0xc3d0421e542843366d23cb8b7add5866709a40fb6087af5c27b4ce173e0a4a6a";

describe("recordLeaf", () => {
  it("is the published leaf of the signing vectors' round", () => {
    expect(recordLeaf(1, ROUND, CREATED)).toBe(CREATED_LEAF);
    expect(recordLeaf(2, ROUND, READY)).toBe(READY_LEAF);
  });

  it("holds the kinds 1 to 5 and no other", () => {
    for (const kind of [1, 2, 3, 4, 5]) {
      expect(recordLeaf(kind, ROUND, CREATED)).toMatch(/^0x[0-9a-f]{64}$/u);
    }
    for (const kind of [0, 6, 255, -1, 1.5]) {
      expect(recordLeaf(kind, ROUND, CREATED)).toBeUndefined();
    }
  });

  it("refuses a value that is not 32 bytes of lowercase hex", () => {
    for (const bad of ["0x", CREATED.slice(2), `${CREATED}00`, "0xAB"]) {
      expect(recordLeaf(1, bad, CREATED)).toBeUndefined();
      expect(recordLeaf(1, ROUND, bad)).toBeUndefined();
    }
  });
});

const THIRD_LEAF =
  "0xdf78c550b3e1cef2beefd032f0591d8776e3048a67a455b0de4bc6aedb601a21";
const FIRST_PAIR =
  "0x6e8f68500f82384a2e2576235018635ab7d49d07c8fd33de902f8c72a7ac9457";
const ROOT_OF_THREE =
  "0xa68a65bbe56eae975ebafd8c305b3cee4a67a09388d2bfd9a042e5ef3f02d306";

describe("rootOfPath", () => {
  it("leads each leaf of the published batch of three to its root, on paths of two and one", () => {
    const paths = [
      [CREATED_LEAF, [READY_LEAF, THIRD_LEAF]],
      [READY_LEAF, [CREATED_LEAF, THIRD_LEAF]],
      [THIRD_LEAF, [FIRST_PAIR]],
    ] as const;
    for (const [leaf, path] of paths) {
      expect(rootOfPath(leaf, path)).toBe(ROOT_OF_THREE);
      expect(path.length).toBeLessThanOrEqual(Math.ceil(Math.log2(3)));
    }
  });

  it("leads both leaves of a pair to the published root", () => {
    expect(rootOfPath(CREATED_LEAF, [READY_LEAF, SECOND_PAIR])).toBe(ROOT);
    expect(rootOfPath(READY_LEAF, [CREATED_LEAF, SECOND_PAIR])).toBe(ROOT);
  });

  it("is the leaf itself with no path", () => {
    expect(rootOfPath(CREATED_LEAF, [])).toBe(CREATED_LEAF);
  });

  it("leads elsewhere when the path is changed or reordered", () => {
    expect(rootOfPath(CREATED_LEAF, [SECOND_PAIR, READY_LEAF])).not.toBe(ROOT);
    expect(rootOfPath(CREATED_LEAF, [READY_LEAF])).not.toBe(ROOT);
  });

  it("refuses a sibling that is not a hash", () => {
    expect(rootOfPath(CREATED_LEAF, ["0x00"])).toBeUndefined();
  });
});
