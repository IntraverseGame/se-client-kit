// Consumer-side sanity bounds (the snapshot package spec, "Bounds"): what the
// vendored schema leaves open and a consumer must not take on trust. The
// validators follow the schema alone and never apply these; a caller that
// renders or stores a validated value runs them on it.

import type { ValidationIssue } from "./evaluator/evaluator.ts";
import type { ValidPlayProblemV2, ValidSnapshotV2 } from "./narrowing-v2.ts";
import type { ValidationResult } from "./validate.ts";

/** Most options a step may have (the schema allows a step list of 256). */
export const MAX_OPTION_COUNT = 256;

/** The caps on a Play API error's strings, in UTF-16 code units. */
export const PROBLEM_LIMITS: Readonly<{
  type: number;
  title: number;
  detail: number;
  instance: number;
  requestId: number;
}> = Object.freeze({
  type: 2048,
  title: 256,
  detail: 4096,
  instance: 2048,
  requestId: 128,
});

/** How deep a book event's `data` may nest: the `data` object is level 1. */
export const EVENT_DATA_MAX_DEPTH = 32;

/** How many values every event's `data` of a Snapshot may hold together. */
export const EVENT_DATA_MAX_VALUES = 10_000;

/** The keyword of every issue a bounds check reports. */
const KEYWORD = "bounds";

type Issues = ValidationIssue[];

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const fail = (issues: Issues, path: string): void => {
  issues.push({ instancePath: path, schemaPath: "", keyword: KEYWORD });
};

const member = (value: unknown, key: string): unknown =>
  isRecord(value) ? value[key] : undefined;

/** A present number must be a safe integer (the schema's `minimum: 0` holds). */
const checkInteger = (
  issues: Issues,
  path: string,
  value: unknown,
  max = Number.MAX_SAFE_INTEGER,
): void => {
  if (value === undefined) return;
  if (!Number.isSafeInteger(value) || (value as number) > max) {
    fail(issues, path);
  }
};

/** A present URL must have a host and no userinfo (`https://user@host`). */
const checkUrl = (issues: Issues, path: string, value: unknown): void => {
  if (value === undefined) return;
  if (typeof value !== "string") return fail(issues, path);
  // The authority ends at the first `/`, `?`, `#`, or `\` (a browser reads a
  // backslash as a slash); an `@` inside it starts the userinfo.
  const authority = /^https:\/\/([^/?#\\]*)/u.exec(value)?.[1];
  if (authority === undefined || authority === "" || authority.includes("@")) {
    fail(issues, path);
  }
};

/** Counts the values of `data`, iteratively; depth and count are capped. */
const checkEventData = (
  issues: Issues,
  path: string,
  data: unknown,
  budget: { remaining: number },
): void => {
  const stack: [unknown, number][] = [[data, 1]];
  for (let entry = stack.pop(); entry !== undefined; entry = stack.pop()) {
    const [value, depth] = entry;
    budget.remaining -= 1;
    if (budget.remaining < 0 || depth > EVENT_DATA_MAX_DEPTH) {
      return fail(issues, path);
    }
    if (typeof value === "object" && value !== null) {
      for (const child of Object.values(value)) stack.push([child, depth + 1]);
    }
  }
};

const checkProofs = (issues: Issues, proofs: unknown): void => {
  const randomness = member(proofs, "randomnessProof");
  checkUrl(
    issues,
    "/proofs/randomnessProof/zkProof/proofLink",
    member(member(randomness, "zkProof"), "proofLink"),
  );
  checkUrl(
    issues,
    "/proofs/fairnessProof/zkProof/proofLink",
    member(member(member(proofs, "fairnessProof"), "zkProof"), "proofLink"),
  );
};

/**
 * A step's `losingIndices`: at most `MAX_OPTION_COUNT` items (a step has no
 * more options), each a safe integer. The schema bounds neither.
 */
const checkLosers = (issues: Issues, path: string, value: unknown): void => {
  if (!Array.isArray(value)) return;
  if (value.length > MAX_OPTION_COUNT) return fail(issues, path);
  value.forEach((loser: unknown, position) => {
    checkInteger(issues, `${path}/${String(position)}`, loser);
  });
};

const checkConfig = (issues: Issues, config: unknown): void => {
  const steps = member(config, "steps");
  if (Array.isArray(steps)) {
    steps.forEach((step: unknown, position) => {
      const at = `/config/steps/${String(position)}`;
      checkInteger(issues, `${at}/index`, member(step, "index"));
      checkInteger(
        issues,
        `${at}/optionCount`,
        member(step, "optionCount"),
        MAX_OPTION_COUNT,
      );
      checkInteger(
        issues,
        `${at}/selectedIndex`,
        member(step, "selectedIndex"),
      );
      checkInteger(issues, `${at}/losingIndex`, member(step, "losingIndex"));
      checkLosers(issues, `${at}/losingIndices`, member(step, "losingIndices"));
    });
  }
  const draw = member(config, "draw");
  checkInteger(issues, "/config/draw/index", member(draw, "index"));
  const events = member(draw, "events");
  if (Array.isArray(events)) {
    const budget = { remaining: EVENT_DATA_MAX_VALUES };
    events.forEach((event: unknown, position) => {
      const at = `/config/draw/events/${String(position)}`;
      checkInteger(issues, `${at}/index`, member(event, "index"));
      const data = member(event, "data");
      if (data !== undefined)
        checkEventData(issues, `${at}/data`, data, budget);
    });
  }
};

/**
 * A version 2 Snapshot's commitment and receipts: Unix seconds and the chain
 * id.
 */
const checkEvidence = (
  issues: Issues,
  proofs: unknown,
  start: unknown,
): void => {
  const commitment = member(proofs, "commitment");
  checkInteger(
    issues,
    "/proofs/commitment/startDeadline",
    member(commitment, "startDeadline"),
  );
  checkInteger(
    issues,
    "/proofs/commitment/domain/chainId",
    member(member(commitment, "domain"), "chainId"),
  );
  const receipts = member(start, "receipts");
  if (Array.isArray(receipts)) {
    receipts.forEach((receipt: unknown, position) => {
      checkInteger(
        issues,
        `/start/receipts/${String(position)}/receivedAt`,
        member(receipt, "receivedAt"),
      );
    });
  }
};

const check = <T>(value: T, issues: Issues): ValidationResult<T> => {
  const [first, ...rest] = issues;
  return first === undefined
    ? { ok: true, value }
    : { ok: false, issues: [first, ...rest] };
};

/**
 * Checks a validated Snapshot against the sanity bounds: `version`, `step`,
 * every step's `index`, `selectedIndex`, `losingIndex`, and every item of
 * `losingIndices` (at most `MAX_OPTION_COUNT` of them), the draw's and every
 * event's `index`, and the commitment's deadline and the receipts' times are
 * safe integers; an `optionCount` is at most `MAX_OPTION_COUNT`; no URL carries
 * userinfo; the events' `data` stays within `EVENT_DATA_MAX_DEPTH` levels and
 * `EVENT_DATA_MAX_VALUES` values. Returns the same value, or the failed
 * locations. Never throws on a validated Snapshot, and an issue holds no value
 * from it.
 */
export const checkSnapshotBounds = <S extends ValidSnapshotV2>(
  snapshot: S,
): ValidationResult<S> => {
  const issues: Issues = [];
  checkInteger(issues, "/version", member(snapshot, "version"));
  checkInteger(issues, "/step", member(snapshot, "step"));
  const links = member(member(snapshot, "context"), "links");
  checkUrl(issues, "/context/links/lobby", member(links, "lobby"));
  checkUrl(issues, "/context/links/deposit", member(links, "deposit"));
  checkProofs(issues, member(snapshot, "proofs"));
  checkEvidence(issues, member(snapshot, "proofs"), member(snapshot, "start"));
  checkConfig(issues, member(snapshot, "config"));
  return check(snapshot, issues);
};

/**
 * Checks a validated Play API error against the caps in `PROBLEM_LIMITS`, and
 * the Snapshot a `ROUND_ACTIVE` error carries against `checkSnapshotBounds`
 * (its issues are at `/snapshot/...`).
 */
export const checkPlayProblemBounds = <P extends ValidPlayProblemV2>(
  problem: P,
): ValidationResult<P> => {
  const issues: Issues = [];
  for (const [key, limit] of Object.entries(PROBLEM_LIMITS)) {
    const text = member(problem, key);
    if (typeof text === "string" && text.length > limit) {
      fail(issues, `/${key}`);
    }
  }
  const snapshot = member(problem, "snapshot");
  if (snapshot !== undefined) {
    const nested = checkSnapshotBounds(snapshot as ValidSnapshotV2);
    if (!nested.ok) {
      for (const issue of nested.issues) {
        issues.push({
          ...issue,
          instancePath: `/snapshot${issue.instancePath}`,
        });
      }
    }
  }
  return check(problem, issues);
};
