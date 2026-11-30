// Check 5 (commitment and reveal) of a config round of any shape
// (specs/verify-page.md, V-12), keyed on the round's kernel version (V-12a), and
// what check 7 (`seed-outcome-check.ts`) shares with it. Each check recomputes
// from the evidence's raw bytes and compares the result with what the evidence
// carries; it never takes a value as given.

import { bytesFromHash, type Hash32, hashFromBytes } from "./hex.ts";
import { KernelError, type KernelErrorCode } from "./kernel-error.ts";
import { type Kernel, kernelFor } from "./kernels.ts";

/** One value the page recomputed, beside the one the evidence carries. */
export type Comparison = {
  /** The evidence field compared: `roundSecretHash`, `seed`, `status`, ... */
  readonly name: string;
  /** The page's value, or `undefined` when the evidence lacks an input. */
  readonly recomputed: string | undefined;
  /** The evidence's value, or `undefined` when it carries none. */
  readonly evidence: string | undefined;
  readonly matches: boolean;
  /**
   * How the two values are labelled, when the default ("recomputed" and
   * "evidence") would misstate them: check 8 compares two of the API's values
   * and recomputes neither.
   */
  readonly labels?:
    | { readonly recomputed: string; readonly evidence: string }
    | undefined;
};

export type KernelCheck =
  /** The round's kernel version is not one this page implements (V-8). */
  | { readonly kind: "not-recomputable"; readonly kernelVersion: number }
  /**
   * An evidence value the kernel cannot take: not `0x` lowercase hex
   * (`not-hex`), or a kernel input error. A mismatch, never a result.
   */
  | {
      readonly kind: "refused";
      readonly name: string;
      readonly error: KernelErrorCode | "not-hex";
    }
  /** Recomputed: `matches` only when every comparison matches. */
  | {
      readonly kind: "recomputed";
      readonly matches: boolean;
      readonly comparisons: readonly Comparison[];
      /** Every value the check recomputed, by name, compared or only shown. */
      readonly values: Readonly<Record<string, string>>;
      /** What the check did not recompute, shown with its result. */
      readonly note?: string | undefined;
      /** Check 7 only: the losers it derived for each played step. */
      readonly losers?: readonly (readonly number[])[] | undefined;
    };

/** The round's statuses once it has ended. */
export type EndedStatus = "won" | "lost" | "canceled";

/** Check 5's evidence, with both reveals. */
export type CommitmentEvidence = {
  /** `randomnessProof.roundSecretHash`, the signed commitment. */
  readonly roundSecretHash: Hash32;
  /** `randomnessProof.roundSecret`, the reveal. */
  readonly roundSecret: Hash32;
  /** `fairnessProof.seedHash`, the commitment. */
  readonly seedHash: Hash32;
  /** `fairnessProof.seed`, the reveal. */
  readonly seed: Hash32;
};

/** The evidence field behind each kernel input error. */
const FIELD_OF: Readonly<Record<KernelErrorCode, string>> = {
  "block-value-length": "blockValue",
  "secret-length": "roundSecret",
  "seed-length": "seed",
  "n-out-of-range": "steps",
  "k-out-of-range": "steps",
  // StepsDerive draws with the fixed label "steps-v1" and m = n - t, so only a
  // step could cause these, and its own checks come first.
  "label-invalid": "steps",
  "m-out-of-range": "steps",
  "house-edge-out-of-range": "houseEdgeWad",
  "max-multiplier-out-of-range": "maxMultiplierMilli",
  "bet-out-of-range": "bet",
  "payout-too-large": "payout",
  "draw-algorithm-version": "drawAlgorithmVersion",
  "weights-empty": "weights",
  "weights-too-many": "weights",
  "weight-out-of-range": "weights",
  "weight-total-zero": "totalWeight",
  "weight-total-too-large": "totalWeight",
  // The table's commitment cannot be built from such a table: the table is not
  // what the API says it committed.
  "table-empty": "merkleRoot",
  "row-value-out-of-range": "merkleRoot",
  "multiplier-not-hundredths": "merkleRoot",
  "cost-invalid": "cost",
  "bet-not-multiple-of-cost": "bet",
};

class NotHex extends Error {
  public readonly field: string;

  public constructor(field: string) {
    super("an evidence value is not 0x-prefixed lowercase hex");
    this.name = "NotHex";
    this.field = field;
  }
}

/** The bytes of an evidence value; throws `NotHex` for anything else. */
export const decode = (field: string, value: string): Uint8Array => {
  const bytes = bytesFromHash(value);
  if (bytes === undefined) throw new NotHex(field);
  return bytes;
};

export const compare = (
  name: string,
  recomputed: string | undefined,
  evidence: string | undefined,
): Comparison => ({
  name,
  recomputed,
  evidence,
  matches: recomputed !== undefined && recomputed === evidence,
});

export type Derived = {
  readonly comparisons: readonly Comparison[];
  readonly values: Readonly<Record<string, string>>;
  readonly note?: string | undefined;
  readonly losers?: readonly (readonly number[])[] | undefined;
};

/**
 * Runs `derive` under the kernel of `kernelVersion`: "not recomputable" for a
 * version the page does not implement, "refused" for a value the kernel cannot
 * take.
 */
export const recompute = async (
  kernelVersion: number,
  derive: (kernel: Kernel) => Promise<Derived>,
): Promise<KernelCheck> => {
  const kernel = kernelFor(kernelVersion);
  if (kernel === undefined) return { kind: "not-recomputable", kernelVersion };
  try {
    const { comparisons, values, note, losers } = await derive(kernel);
    return {
      kind: "recomputed",
      matches: comparisons.every(comparison => comparison.matches),
      comparisons,
      values,
      note,
      losers,
    };
  } catch (error) {
    if (error instanceof NotHex) {
      return { kind: "refused", name: error.field, error: "not-hex" };
    }
    if (error instanceof KernelError) {
      return { kind: "refused", name: FIELD_OF[error.code], error: error.code };
    }
    throw error;
  }
};

/**
 * Check 5: each commitment is the SHA-256 of its reveal's raw 32 bytes,
 * `roundSecretHash = SHA-256(roundSecret)` and `seedHash = SHA-256(seed)`.
 */
export const checkCommitments = (
  kernelVersion: number,
  evidence: CommitmentEvidence,
): Promise<KernelCheck> =>
  recompute(kernelVersion, async kernel => {
    const secret = decode("roundSecret", evidence.roundSecret);
    const seed = decode("seed", evidence.seed);
    const values = {
      roundSecretHash: hashFromBytes(await kernel.roundSecretHash(secret)),
      seedHash: hashFromBytes(await kernel.seedHash(seed)),
    };
    return {
      comparisons: [
        compare(
          "roundSecretHash",
          values.roundSecretHash,
          evidence.roundSecretHash,
        ),
        compare("seedHash", values.seedHash, evidence.seedHash),
      ],
      values,
    };
  });
