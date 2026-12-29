// The verifier status body (V-43), read closed by the readers of
// `verify-readers.ts`. A body that contradicts itself does not validate: a
// clean result is only ever shown for an answer that supports it. Pure.

import {
  Bad,
  dateTime,
  int,
  isRecord,
  list,
  member,
  nested,
  optional,
  type Read,
  shape,
  text,
} from "./verify-readers.ts";
import { recordIncident } from "./verify-records.ts";

const STATES = ["mismatch", "starting", "stale", "degraded", "ok"] as const;

/** The document's `maxItems` of the listed mismatches. */
export const MISMATCHES_LISTED_MAX = 50;
/** The document's `maxItems` of the incidents. */
export const INCIDENTS_LISTED_MAX = 50;
/** The process reports `stale` itself above this lag. */
const OK_LAG_MAX_SECONDS = 15 * 60;

const optionalDateTime = (v: unknown): Read<Date | undefined> =>
  optional(v, dateTime);
const count = (v: unknown): Read<number> => int(v, 0);
const anyText = (v: unknown): Read<string> => text(v);

export const STATUS_MISMATCH_FIELDS = {
  roundId: anyText,
  check: anyText,
  firstSeenAt: dateTime,
};
export const STATUS_MISMATCHES_FIELDS = {
  count,
  rounds: list(
    nested(s => shape(s, STATUS_MISMATCH_FIELDS)),
    MISMATCHES_LISTED_MAX,
  ),
};
export const STATUS_COVERAGE_FIELDS = {
  scopeFrom: optionalDateTime,
  scopeTo: optionalDateTime,
  roundsInScope: count,
  roundsChecked: count,
  roundsUnchecked: count,
  oldestUncheckedSeconds: count,
  scope: anyText,
};
export const STATUS_LAST_SWEEP_FIELDS = {
  completedAt: optionalDateTime,
  durationSeconds: (v: unknown) => optional(v, count),
};
export const STATUS_TAIL_FIELDS = {
  completedAt: optionalDateTime,
  lagSeconds: count,
};
export const STATUS_KERNEL_FIELDS = { version: count };
export const VERIFIER_STATUS_FIELDS = {
  state: member(STATES),
  mismatches: nested(s => shape(s, STATUS_MISMATCHES_FIELDS)),
  coverage: nested(s => shape(s, STATUS_COVERAGE_FIELDS)),
  lastSweep: nested(s => shape(s, STATUS_LAST_SWEEP_FIELDS)),
  tail: nested(s => shape(s, STATUS_TAIL_FIELDS)),
  kernel: nested(s => shape(s, STATUS_KERNEL_FIELDS)),
  asOf: dateTime,
  // Optional here though the document requires it: an environment that has not
  // deployed it yet still answers a status worth showing.
  incidents: (v: unknown) =>
    optional(v, list(recordIncident, INCIDENTS_LISTED_MAX)),
};

const read = (body: unknown) =>
  isRecord(body) ? shape(body, VERIFIER_STATUS_FIELDS) : Bad;

export type VerifierStatus = Exclude<ReturnType<typeof read>, typeof Bad>;

const scopeAgrees = ({
  scopeFrom,
  scopeTo,
}: VerifierStatus["coverage"]): boolean =>
  scopeFrom === undefined || scopeTo === undefined
    ? scopeFrom === scopeTo
    : scopeFrom <= scopeTo;

const agrees = ({
  state,
  mismatches,
  coverage,
  lastSweep,
  tail,
}: VerifierStatus): boolean =>
  scopeAgrees(coverage) &&
  (state === "mismatch") === mismatches.count > 0 &&
  mismatches.rounds.length <= mismatches.count &&
  coverage.roundsChecked + coverage.roundsUnchecked <= coverage.roundsInScope &&
  (state !== "ok" ||
    (lastSweep.completedAt !== undefined &&
      tail.lagSeconds <= OK_LAG_MAX_SECONDS &&
      (coverage.roundsChecked === 0 || coverage.scopeFrom !== undefined)));

/** The status in `body`, or `undefined` when it does not validate. */
export const parseStatus = (body: unknown): VerifierStatus | undefined => {
  const status = read(body);
  return status !== Bad && agrees(status) ? status : undefined;
};

/** The process reports `stale` itself once its last full check is this old. */
export const SWEEP_MAX_AGE_MS = 48 * 60 * 60 * 1000;

/** The process answers with a report seconds old, so an older one is stored. */
export const REPORT_MAX_AGE_MS = 15 * 60 * 1000;

/** Whether the report or its last full check is too old, at `nowMs`, for `ok`. */
export const isOutdated = (
  { asOf, lastSweep }: VerifierStatus,
  nowMs: number,
): boolean =>
  nowMs - asOf.getTime() > REPORT_MAX_AGE_MS ||
  (lastSweep.completedAt !== undefined &&
    nowMs - lastSweep.completedAt.getTime() > SWEEP_MAX_AGE_MS);
