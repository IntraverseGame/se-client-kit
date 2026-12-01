// VT-2 (specs/verify-page.md): WeightedDraw and the book Draw against the
// fairness kernel's public vector sets `kernel/public/v1/weighted-draw` and
// `kernel/public/v1/book-draw` (the draw and the payout of a base bet, #291).

import { describe, expect, it } from "vitest";

import {
  bookTableOf,
  field,
  type KernelVector,
  vectorsOf,
  weightsOf,
} from "./fixtures/kernel-vectors.ts";
import { bytesFromHex } from "./hex.ts";
import { KernelError } from "./kernel-error.ts";
import { kernelFor } from "./kernels.ts";
import {
  type BookDraw,
  bookDraw,
  bookPayout,
  weightedDraw,
} from "./weighted-draw.ts";

const seedOf = (vector: KernelVector): Uint8Array => {
  const bytes = bytesFromHex(field(vector.input, "seed", vector.id));
  if (bytes === undefined) throw new TypeError(`${vector.id}: seed not hex`);
  return bytes;
};

const errorOf = (call: () => unknown): string | undefined => {
  try {
    call();
  } catch (error) {
    if (error instanceof KernelError) return error.code;
    throw error;
  }
  return undefined;
};

const call = (vector: KernelVector): BookDraw => {
  const { version, rows } = bookTableOf(vector);
  return bookDraw(version, seedOf(vector), rows);
};

const drawSet = vectorsOf("weighted-draw");
const bookSet = vectorsOf("book-draw");

describe("kernel/public/v1/weighted-draw", () => {
  it("has the vendored set's 59 vectors, 12 of them errors", () => {
    expect(drawSet).toHaveLength(59);
    expect(drawSet.filter(v => v.error !== undefined)).toHaveLength(12);
  });

  it.each(drawSet.filter(v => v.error === undefined).map(v => [v.id, v]))(
    "%s: the row, r, and the counter it was accepted at",
    (_, vector) => {
      expect(weightedDraw(seedOf(vector), weightsOf(vector))).toEqual({
        index: BigInt(vector.expected["index"] as number),
        r: BigInt(field(vector.expected, "r", vector.id)),
        ctr: BigInt(vector.expected["acceptedAtCtr"] as number),
      });
    },
  );

  it.each(drawSet.filter(v => v.error !== undefined).map(v => [v.id, v]))(
    "%s: refused with the vector's error",
    (_, vector) => {
      expect(
        errorOf(() => weightedDraw(seedOf(vector), weightsOf(vector))),
      ).toBe(vector.error);
    },
  );
});

/** The set's `bet`, the kernel's base bet. */
const betOf = (vector: KernelVector): bigint =>
  BigInt(field(vector.input, "bet", vector.id));

describe("kernel/public/v1/book-draw", () => {
  it("has the vendored set's 38 vectors, 11 of them errors", () => {
    expect(bookSet).toHaveLength(38);
    expect(bookSet.filter(v => v.error !== undefined)).toHaveLength(11);
  });

  it.each(bookSet.filter(v => v.error === undefined).map(v => [v.id, v]))(
    "%s: the row, r, the counter, and the row's multiplier",
    (_, vector) => {
      expect(call(vector)).toEqual({
        index: BigInt(vector.expected["index"] as number),
        r: BigInt(field(vector.expected, "r", vector.id)),
        ctr: BigInt(vector.expected["acceptedAtCtr"] as number),
        multiplierMilli: BigInt(
          field(vector.expected, "multiplierMilli", vector.id),
        ),
      });
    },
  );

  it.each(bookSet.filter(v => v.error === undefined).map(v => [v.id, v]))(
    "%s: the payout of the drawn row's multiplier",
    (_, vector) => {
      expect(bookPayout(betOf(vector), call(vector).multiplierMilli)).toBe(
        BigInt(field(vector.expected, "payout", vector.id)),
      );
    },
  );

  // The payout's errors (`bet-out-of-range`, `payout-too-large`) are not the
  // draw's: their draw succeeds and the payout is refused with the error.
  const PAYOUT_ERRORS = new Set(["bet-out-of-range", "payout-too-large"]);
  const drawErrors = bookSet.filter(
    v => v.error !== undefined && !PAYOUT_ERRORS.has(v.error),
  );
  const payoutErrors = bookSet.filter(
    v => v.error !== undefined && PAYOUT_ERRORS.has(v.error),
  );

  it("has 8 draw errors and 3 payout errors", () => {
    expect([drawErrors.length, payoutErrors.length]).toEqual([8, 3]);
  });

  it.each(drawErrors.map(v => [v.id, v]))(
    "%s: refused with the vector's error",
    (_, vector) => {
      expect(errorOf(() => call(vector))).toBe(vector.error);
    },
  );

  it.each(payoutErrors.map(v => [v.id, v]))(
    "%s: its draw succeeds and its payout is refused with the vector's error",
    (_, vector) => {
      expect(
        errorOf(() => bookPayout(betOf(vector), call(vector).multiplierMilli)),
      ).toBe(vector.error);
    },
  );
});

describe("kernel version 1", () => {
  it("draws with drawAlgorithmVersion 1", () => {
    const [vector] = bookSet.filter(v => v.error === undefined) as [
      KernelVector,
    ];
    const { rows } = bookTableOf(vector);
    expect(kernelFor(1)?.bookDraw(seedOf(vector), rows)).toEqual(
      bookDraw(1n, seedOf(vector), rows),
    );
    expect(kernelFor(1)?.bookPayout(1999n, 1999n)).toBe(
      bookPayout(1999n, 1999n),
    );
  });
});
