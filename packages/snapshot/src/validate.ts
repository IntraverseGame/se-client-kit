import {
  type AmountRequest,
  snapshotSchema,
  snapshotSchemaV2,
} from "@intraverse/se-client-contracts";

import {
  createEvaluator,
  type Evaluator,
  type ValidationIssue,
} from "./evaluator/evaluator.ts";
import type { ValidPlayProblemV2, ValidSnapshotV2 } from "./narrowing-v2.ts";
import type { ValidPlayProblem, ValidSnapshot } from "./narrowing.ts";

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

const SCHEMAS = { 1: snapshotSchema, 2: snapshotSchemaV2 } as const;

/**
 * One evaluator per schema, each created on first use, so importing does no
 * work.
 */
const evaluators: Partial<Record<1 | 2, Evaluator>> = {};

const validateAgainst = <T>(
  version: 1 | 2,
  ref: string,
  input: unknown,
): ValidationResult<T> => {
  const evaluator = (evaluators[version] ??= createEvaluator(SCHEMAS[version]));
  const [first, ...rest] = evaluator(ref, input);
  if (first === undefined) {
    // The schema accepted the value, which is what the type states.
    return { ok: true, value: input as T };
  }
  return { ok: false, issues: [first, ...rest] };
};

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null;

/**
 * The version a document names in `schema`; anything but `se.snapshot/2` is
 * checked by version 1's schema, which refuses an unknown value at `/schema`.
 * Never throws: a hostile value falls through to the evaluator, which reports
 * it.
 */
const versionOf = (document: unknown): 1 | 2 => {
  try {
    return isRecord(document) && document["schema"] === "se.snapshot/2" ? 2 : 1;
  } catch {
    return 1;
  }
};

/**
 * Validates an untrusted value as a `se.snapshot/1` Snapshot only. Never
 * throws.
 */
export const validateSnapshot = (
  input: unknown,
): ValidationResult<ValidSnapshot> => validateAgainst(1, "#", input);

/** Validates an untrusted value as a typed Play API error. Never throws. */
export const validatePlayProblem = (
  input: unknown,
): ValidationResult<ValidPlayProblem> =>
  validateAgainst(1, "#/$defs/PlayProblem", input);

/** Validates a value as a request-side amount. Never throws. */
export const validateAmountRequest = (
  input: unknown,
): ValidationResult<AmountRequest> =>
  validateAgainst(1, "#/$defs/AmountRequest", input);

/**
 * Validates an untrusted value as a `se.snapshot/2` Snapshot only. Never
 * throws.
 */
export const validateSnapshotV2 = (
  input: unknown,
): ValidationResult<ValidSnapshotV2> => validateAgainst(2, "#", input);

/**
 * Validates an untrusted value against the schema its `schema` member names
 * (`se.snapshot/1` or `se.snapshot/2`); an unknown value is refused at
 * `/schema`. The caller reads `value.schema` to know which. Never throws.
 */
export const validateAnySnapshot = (
  input: unknown,
): ValidationResult<ValidSnapshot | ValidSnapshotV2> =>
  validateAgainst(versionOf(input), "#", input);

/**
 * Validates a typed Play API error whose `ROUND_ACTIVE` Snapshot may be of
 * either version (the one its `snapshot.schema` names). Never throws.
 */
export const validateAnyPlayProblem = (
  input: unknown,
): ValidationResult<ValidPlayProblem | ValidPlayProblemV2> => {
  let version: 1 | 2 = 1;
  try {
    version = isRecord(input) ? versionOf(input["snapshot"]) : 1;
  } catch {
    // The evaluator reports it.
  }
  return validateAgainst(version, "#/$defs/PlayProblem", input);
};
