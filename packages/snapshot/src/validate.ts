import {
  type AmountRequest,
  snapshotSchemaV2,
} from "@intraverse/se-client-contracts";

import {
  createEvaluator,
  type Evaluator,
  type ValidationIssue,
} from "./evaluator/evaluator.ts";
import type { ValidPlayProblemV2, ValidSnapshotV2 } from "./narrowing-v2.ts";

/**
 * The outcome of a validation: the value, typed, or the failed keywords in
 * evaluation order (`issues[0]` is the first failure). An issue holds locations
 * only, never a value from the document.
 */
export type ValidationResult<T> =
  | { readonly ok: true; readonly value: T }
  | {
      readonly ok: false;
      readonly issues: readonly [ValidationIssue, ...ValidationIssue[]];
    };

/** One evaluator, created on first use, so importing does no work. */
let evaluator: Evaluator | undefined;

const validateAgainst = <T>(
  ref: string,
  input: unknown,
): ValidationResult<T> => {
  evaluator ??= createEvaluator(snapshotSchemaV2);
  const [first, ...rest] = evaluator(ref, input);
  if (first === undefined) {
    // The schema accepted the value, which is what the type states.
    return { ok: true, value: input as T };
  }
  return { ok: false, issues: [first, ...rest] };
};

/** Validates an untrusted value as a `se.snapshot/2` Snapshot. Never throws. */
export const validateSnapshotV2 = (
  input: unknown,
): ValidationResult<ValidSnapshotV2> => validateAgainst("#", input);

/**
 * Validates an untrusted value as a typed Play API error, whose `ROUND_ACTIVE`
 * Snapshot is `se.snapshot/2`. Never throws.
 */
export const validatePlayProblem = (
  input: unknown,
): ValidationResult<ValidPlayProblemV2> =>
  validateAgainst("#/$defs/PlayProblem", input);

/** Validates a value as a request-side amount. Never throws. */
export const validateAmountRequest = (
  input: unknown,
): ValidationResult<AmountRequest> =>
  validateAgainst("#/$defs/AmountRequest", input);
