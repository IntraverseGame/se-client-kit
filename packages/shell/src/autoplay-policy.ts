// Autoplay's policy (W-61; the backend's ADR-072): the operator's rule for the
// session, read only from the latest validated Snapshot's `context.autoplay`
// (`se.snapshot/2`). It is the one source of autoplay: the environment
// document's `autoplay` field is deprecated and ignored. Book (`playback`)
// rounds take it, and config (`steps`) rounds only where the operators turned
// `stepsAutoplay` on (ADR-027). Fail closed: no Snapshot, a Snapshot of another
// schema, one without the field, steps rounds without `stepsAutoplay`, or
// counts that are not strictly ascending (a server promise the schema cannot
// state) all mean autoplay off.
// The policy is read again from every Snapshot, so a later Snapshot that
// removes or changes it takes effect at once (autoplay-run.ts stops a run it
// no longer allows). No member is an amount of money.

import type { AutoplayRequest } from "./autoplay-types.ts";

/** The operator's autoplay rule for the session, as the Snapshot states it. */
export type AutoplayPolicy = {
  /** The counts the player may choose, strictly ascending. */
  readonly counts: readonly number[];
  /** The least time, in milliseconds, between two rounds of a run. */
  readonly minIntervalMs: number;
  /** A run cannot begin without the player's loss limit. */
  readonly requireLossLimit: boolean;
};

/**
 * What the policy is read from: the fields of a validated Snapshot it needs. A
 * validated `se.snapshot/2` Snapshot is assignable to it as it is.
 */
export type AutoplayPolicySource = {
  readonly schema?: string;
  readonly presentation: string;
  readonly context: { readonly autoplay?: AutoplayPolicy };
};

const SNAPSHOT_V2 = "se.snapshot/2";

const strictlyAscending = (counts: readonly number[]): boolean =>
  counts.length > 0 &&
  counts.every(
    (count, index) => index === 0 || (counts[index - 1] as number) < count,
  );

/**
 * The policy `snapshot` states, frozen, or `undefined` (autoplay off): only a
 * `se.snapshot/2` Snapshot of book rounds (`playback`), or of config rounds
 * (`steps`) with `stepsAutoplay`, whose `context.autoplay` lists strictly
 * ascending counts offers autoplay.
 */
export const autoplayPolicyOf = (
  snapshot?: AutoplayPolicySource,
  stepsAutoplay = false,
): AutoplayPolicy | undefined => {
  if (
    snapshot === undefined ||
    snapshot.schema !== SNAPSHOT_V2 ||
    (snapshot.presentation !== "playback" && !stepsAutoplay)
  ) {
    return undefined;
  }
  const policy = snapshot.context.autoplay;
  if (policy === undefined || !strictlyAscending(policy.counts)) {
    return undefined;
  }
  return Object.freeze({
    counts: Object.freeze([...policy.counts]),
    minIntervalMs: policy.minIntervalMs,
    requireLossLimit: policy.requireLossLimit,
  });
};

/**
 * Whether `policy` allows a run of `request`: a count it offers, an interval of
 * at least its own, and a loss limit where it requires one.
 */
export const policyAllows = (
  policy: AutoplayPolicy | undefined,
  request: Pick<AutoplayRequest, "count" | "minIntervalMs" | "lossLimit">,
): boolean =>
  policy !== undefined &&
  policy.counts.includes(request.count) &&
  request.minIntervalMs >= policy.minIntervalMs &&
  (!policy.requireLossLimit || request.lossLimit !== undefined);

/** Whether the policy `snapshot` states allows a run of `request`. */
export const snapshotAllows = (
  snapshot: AutoplayPolicySource | undefined,
  request: Pick<AutoplayRequest, "count" | "minIntervalMs" | "lossLimit">,
  stepsAutoplay = false,
): boolean => policyAllows(autoplayPolicyOf(snapshot, stepsAutoplay), request);
