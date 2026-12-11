import {
  type Amount,
  type AmountRequest,
  type BookDraw,
  snapshotValidationSchemaV2,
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

/**
 * One evaluator, created on first use, so importing does no work. It reads
 * `se.snapshot/2` without its annotations, which judges every value as the
 * vendored document does (`validation-schema.test.ts`).
 */
let evaluator: Evaluator | undefined;

const validateAgainst = <T>(
  ref: string,
  input: unknown,
): ValidationResult<T> => {
  evaluator ??= createEvaluator(snapshotValidationSchemaV2);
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

/**
 * A book start's result, as the start's answer carries it (W-86): the draw and
 * the payout, each valid against the schema's `BookDraw` and `Amount`. Not a
 * Snapshot, and not signed: only the answer's receipt is.
 */
export type ValidStartResult = {
  readonly draw: BookDraw;
  readonly payout: Amount;
};

const prefixed = (
  member: string,
  issues: readonly ValidationIssue[],
): ValidationIssue[] =>
  issues.map(issue => ({
    ...issue,
    instancePath: `/${member}${issue.instancePath}`,
  }));

const EVALUATION: readonly [ValidationIssue] = [
  { instancePath: "", schemaPath: "", keyword: "evaluation" },
];

/**
 * Validates the `draw` (`BookDraw`) and `payout` (`Amount`) of an untrusted
 * start answer (W-86); the answer's other members are not read. Both must be
 * present: the Play API document makes them optional ("once drawn"), and an
 * answer without either is no result. Never throws: a body that is not JSON (a
 * throwing getter, a proxy) is one issue with the keyword `evaluation`.
 */
export const validateStartResult = (
  body: unknown,
): ValidationResult<ValidStartResult> => {
  let draw: unknown;
  let payout: unknown;
  try {
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return {
        ok: false,
        issues: [{ instancePath: "", schemaPath: "", keyword: "type" }],
      };
    }
    const record = body as Readonly<Record<string, unknown>>;
    draw = Object.hasOwn(record, "draw") ? record["draw"] : undefined;
    payout = Object.hasOwn(record, "payout") ? record["payout"] : undefined;
  } catch {
    return { ok: false, issues: EVALUATION };
  }
  const issues: ValidationIssue[] = [];
  for (const [member, value, ref] of [
    ["draw", draw, "#/$defs/BookDraw"],
    ["payout", payout, "#/$defs/Amount"],
  ] as const) {
    if (value === undefined) {
      issues.push({
        instancePath: `/${member}`,
        schemaPath: "",
        keyword: "required",
      });
      continue;
    }
    const result = validateAgainst(ref, value);
    if (result.ok) continue;
    // One at a time: a spread of every issue can pass the engine's argument
    // limit (a `draw` with very many invalid events) and throw.
    for (const issue of prefixed(member, result.issues)) issues.push(issue);
  }
  const [first, ...rest] = issues;
  if (first !== undefined) return { ok: false, issues: [first, ...rest] };
  return {
    ok: true,
    value: { draw: draw as BookDraw, payout: payout as Amount },
  };
};

/** Validates a value as a request-side amount. Never throws. */
export const validateAmountRequest = (
  input: unknown,
): ValidationResult<AmountRequest> =>
  validateAgainst("#/$defs/AmountRequest", input);
