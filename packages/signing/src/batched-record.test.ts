// The two messages of a batched record (T-62), against signatures recorded with
// Foundry `cast wallet sign --data` by secp256k1 secret key 2.

import { describe, expect, it } from "vitest";

import {
  type BatchHead,
  hashBatchHead,
  hashRecordStatement,
  type RecordStatement,
  recoverBatchHead,
  recoverRecordStatement,
} from "./batched-record.ts";
import { encodeType, typeHash } from "./eip712.ts";
import { decodeHex, encodeHex } from "./hex.ts";
import { keccak256 } from "./keccak.ts";
import type { Domain } from "./messages.ts";
import { BATCH_HEAD, RECORD_STATEMENT } from "./types.ts";

const SIGNER = "0x2B5AD5c4795c026514f8317c7a215E218DcCD6cF";
const domain: Domain = {
  name: "SuperEngine",
  version: "1",
  chainId: 31337n,
  verifyingContract: "0x5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e",
};
const statement: RecordStatement = {
  version: 1,
  kind: 3,
  roundId: "0xed7c4e4cb9935113c3f0b368fd17da348da904d2b166bab546af6729274c8388",
  evidence:
    "0x7abad2e5bdbd10f8a531a4fb471443650ae62ba2e034874d6d3f529144c447f3",
};
const STATEMENT_SIGNATURE =
  "0x7bffcc2f8241a965c2a258f80aada95a08a59c23dc66db5c5e65a2c05b10b3ac39ce78f0223dc1d7334a5e685869582d13ec69c07598629cfeec1454bbe0a4f71b";
const head: BatchHead = {
  seq: 9_007_199_254_740_993n,
  root: "0xc3d0421e542843366d23cb8b7add5866709a40fb6087af5c27b4ce173e0a4a6a",
  leafCount: 4,
  prevHead:
    "0x1a071bd6f947cb53c1d23db6201abfd3e7b0ab54fda0959238dae6f88bea5f88",
  closedAt: 1_800_000_000n,
};
const HEAD_SIGNATURE =
  "0x4e39d6c83b7f7139e22a25e274bc864ef0be8b289923591e91f0b7c8bbf197e725ff4ad2a1341b4f533730f572b80005387ebddd1db4a365b9c5364739c3c73d1b";
const OTHER = `0x${"11".repeat(32)}` as const;

describe("RecordStatement", () => {
  it("has the published type", () => {
    expect(encodeType(RECORD_STATEMENT)).toBe(
      "RecordStatement(uint8 version,uint8 kind,bytes32 roundId,bytes32 evidence)",
    );
    expect(typeHash(RECORD_STATEMENT)).toBe(
      "0x513b43e83dd18eb668996ed4de01706b7a4d388ccb0d48c0a422c29d111d60b9",
    );
  });

  it("recovers to its signer", () => {
    expect(recoverRecordStatement(domain, statement, STATEMENT_SIGNATURE)).toBe(
      SIGNER,
    );
  });

  it.each([
    ["version", { version: 2 }],
    ["kind", { kind: 4 }],
    ["round", { roundId: OTHER }],
    ["evidence", { evidence: OTHER }],
  ])("recovers elsewhere when its %s changes", (_, change) => {
    const changed = { ...statement, ...change };
    expect(
      recoverRecordStatement(domain, changed, STATEMENT_SIGNATURE),
    ).not.toBe(SIGNER);
    expect(hashRecordStatement(changed)).not.toBe(
      hashRecordStatement(statement),
    );
  });

  it("recovers elsewhere under another domain", () => {
    expect(
      recoverRecordStatement(
        { ...domain, chainId: 1n },
        statement,
        STATEMENT_SIGNATURE,
      ),
    ).not.toBe(SIGNER);
  });

  it("refuses a kind outside uint8 and a signature that is not canonical", () => {
    expect(() => hashRecordStatement({ ...statement, kind: 256 })).toThrow(
      expect.objectContaining({ code: "invalid-input" }),
    );
    expect(() => recoverRecordStatement(domain, statement, "0x00")).toThrow(
      expect.objectContaining({ name: "SigningError" }),
    );
  });
});

describe("BatchHead", () => {
  it("has the published type", () => {
    expect(encodeType(BATCH_HEAD)).toBe(
      "BatchHead(uint64 seq,bytes32 root,uint32 leafCount,bytes32 prevHead,uint64 closedAt)",
    );
    expect(typeHash(BATCH_HEAD)).toBe(
      "0xaa3df635cb8dd77f93831c2840a26c1f1150f1f65b0eb2190c42d6ea6a77ed81",
    );
  });

  it("recovers to its signer, past the safe integers too", () => {
    expect(recoverBatchHead(domain, head, HEAD_SIGNATURE)).toBe(SIGNER);
  });

  it.each([
    ["seq", { seq: 9_007_199_254_740_992n }],
    ["root", { root: OTHER }],
    ["leafCount", { leafCount: 5 }],
    ["prevHead", { prevHead: OTHER }],
    ["closedAt", { closedAt: 1_800_000_001n }],
  ])("recovers elsewhere when its %s changes", (_, change) => {
    const changed = { ...head, ...change };
    expect(recoverBatchHead(domain, changed, HEAD_SIGNATURE)).not.toBe(SIGNER);
    expect(hashBatchHead(changed)).not.toBe(hashBatchHead(head));
  });

  it("is not the hash the next head names, which binds the signer too", () => {
    const first: BatchHead = {
      seq: 1n,
      root: "0x457865f037880cca5168514d0a8fdf5e3a84c2852ca7836d35df4c949e7b3bf6",
      leafCount: 3,
      prevHead: `0x${"00".repeat(32)}`,
      closedAt: 1_800_000_000n,
    };
    const structHash =
      "0x725cef0139adcceb841a285b6313cf6349309aee29991b51724b3466da8bc0c8";
    expect(hashBatchHead(first)).toBe(structHash);
    const headHash = (signer: string): string =>
      encodeHex(
        keccak256(
          decodeHex(
            `0x${structHash.slice(2)}${signer.slice(2).padStart(64, "0")}`,
            64,
          ),
        ),
      );
    expect(headHash("0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC")).toBe(
      "0x6e74a40bbce036f34b77495758034d208c08920734c76ea8181112f30bb26e34",
    );
    expect(headHash("0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65")).toBe(
      "0x63704f1dca4cf1c2dda0162f341d471e3806f397b68872459d3df97e68ac70d9",
    );
  });

  it("refuses a leaf count outside uint32", () => {
    expect(() => hashBatchHead({ ...head, leafCount: 2 ** 32 })).toThrow(
      expect.objectContaining({ code: "invalid-input" }),
    );
  });
});
