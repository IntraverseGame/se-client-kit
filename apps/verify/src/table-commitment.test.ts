// VT-2 (specs/verify-page.md): a book table's commitment against the fairness
// kernel's public vector set `kernel/public/v1/book-table-commitment`, and the
// pacing of a table larger than one block of hashing.

import { keccak256 } from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import {
  commitmentRowsOf,
  field,
  vectorsOf,
} from "./fixtures/kernel-vectors.ts";
import { hexFromBytes } from "./hex.ts";
import { KernelError } from "./kernel-error.ts";
import { BLOCK } from "./kernel-words.ts";
import { type TableRow, tableCommitment } from "./table-commitment.ts";

const set = vectorsOf("book-table-commitment");

const word = (value: bigint): Uint8Array => {
  const out = new Uint8Array(32);
  let rest = value;
  for (let i = 31; i >= 0; i -= 1) {
    out[i] = Number(rest & 0xffn);
    rest >>= 8n;
  }
  return out;
};

const concat = (...parts: Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(parts.reduce((n, part) => n + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
};

/** The root by the set's description, written the plain recursive way. */
const naiveRoot = (rows: readonly TableRow[]): string => {
  const n = rows.length;
  const nodes = Array.from<Uint8Array>({ length: 2 * n - 1 });
  let start = 0n;
  rows.forEach((row, i) => {
    nodes[2 * n - 2 - i] = keccak256(
      concat(
        word(BigInt(i)),
        word(row.id),
        word(start),
        word(row.weight),
        word(row.payoutMultiplier),
      ),
    );
    start += row.weight;
  });
  for (let i = n - 2; i >= 0; i -= 1) {
    const a = nodes[2 * i + 1] as Uint8Array;
    const b = nodes[2 * i + 2] as Uint8Array;
    const [low, high] = hexFromBytes(a) <= hexFromBytes(b) ? [a, b] : [b, a];
    nodes[i] = keccak256(concat(low, high));
  }
  return hexFromBytes(nodes[0] as Uint8Array);
};

describe("kernel/public/v1/book-table-commitment", () => {
  it("has the vendored set's 9 vectors, 1 of them an error", () => {
    expect(set).toHaveLength(9);
    expect(set.filter(v => v.error !== undefined)).toHaveLength(1);
  });

  it.each(set.filter(v => v.error === undefined).map(v => [v.id, v]))(
    "%s: the Merkle root, the entry count, and the total weight",
    async (_, vector) => {
      const commitment = await tableCommitment(commitmentRowsOf(vector));
      expect({
        merkleRoot: hexFromBytes(commitment.merkleRoot),
        entryCount: commitment.entryCount,
        totalWeight: commitment.totalWeight,
      }).toEqual({
        merkleRoot: field(vector.expected, "merkleRoot", vector.id),
        entryCount: BigInt(vector.expected["entryCount"] as number),
        totalWeight: BigInt(field(vector.expected, "totalWeight", vector.id)),
      });
    },
  );

  it.each(set.filter(v => v.error !== undefined).map(v => [v.id, v]))(
    "%s: refused with the vector's error",
    async (_, vector) => {
      await expect(
        tableCommitment(commitmentRowsOf(vector)),
      ).rejects.toMatchObject({
        name: "KernelError",
        code: vector.error,
      });
    },
  );
});

describe("a table's rows", () => {
  const row: TableRow = { id: 1n, weight: 1n, payoutMultiplier: 1n };
  const MAX = (1n << 64n) - 1n;

  it.each<[string, TableRow]>([
    ["an id above 2^64 - 1", { ...row, id: MAX + 1n }],
    ["a weight above 2^64 - 1", { ...row, weight: MAX + 1n }],
    [
      "a payout multiplier above 2^64 - 1",
      { ...row, payoutMultiplier: MAX + 1n },
    ],
    ["a negative weight", { ...row, weight: -1n }],
  ])("refuses %s", async (_what, bad) => {
    const error = await tableCommitment([row, bad]).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(KernelError);
    expect((error as KernelError).code).toBe("row-value-out-of-range");
  });
});

describe("a table of more than one block of hashing", () => {
  const rows: TableRow[] = Array.from({ length: BLOCK * 2 + 3 }, (_, i) => ({
    id: BigInt(i + 1),
    weight: BigInt((i % 7) + 1),
    payoutMultiplier: BigInt(i % 11),
  }));

  it("gives the plain computation's root, yielding between blocks", async () => {
    const commitment = await tableCommitment(rows);
    expect(hexFromBytes(commitment.merkleRoot)).toBe(naiveRoot(rows));
    expect(commitment.entryCount).toBe(BigInt(rows.length));
    expect(commitment.totalWeight).toBe(
      rows.reduce((sum, r) => sum + r.weight, 0n),
    );
  });

  it("rejects with an AbortError when the signal aborts", async () => {
    const controller = new AbortController();
    const run = tableCommitment(rows, controller.signal);
    controller.abort();
    await expect(run).rejects.toMatchObject({ name: "AbortError" });
  });

  it("does not hash at all for a signal that is aborted already, past the first block", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      tableCommitment(rows, controller.signal),
    ).rejects.toMatchObject({ name: "AbortError" });
  });
});
