// Test-only: the reads that carry the operator's autoplay policy (W-61), the
// only source of autoplay: the vendored `se.snapshot/2` vectors, as the shell
// hands them over, with their `context.autoplay` set or removed. The policy's
// shape is the vendored schema's, so a Snapshot stays valid (the counts' order
// is the one rule the schema cannot state).

import { snapshotV2ValidVectors } from "@intraverse/se-client-contracts/testing";
import type {
  AutoplayPolicy,
  SessionRead,
  ValidSnapshotV2,
} from "@intraverse/se-client-shell";

/** The policy the autoplay tests' book Snapshots state by default. */
export const AUTOPLAY_POLICY: AutoplayPolicy = Object.freeze({
  counts: Object.freeze([10, 25]),
  minIntervalMs: 2500,
  requireLossLimit: false,
});

/** A `se.snapshot/2` vector as the shell hands it over, as it is. */
export const v2Read = (name: string): SessionRead => {
  const file = snapshotV2ValidVectors[name] as { readonly input: unknown };
  return {
    kind: "snapshot",
    snapshot: structuredClone(file.input) as ValidSnapshotV2,
  };
};

/**
 * `read`'s Snapshot with `context.autoplay` set to `policy`, or removed when
 * `policy` is `null`, and its `version` set when given (a later read).
 */
export const withAutoplay = (
  read: SessionRead,
  policy: AutoplayPolicy | null,
  version?: number,
): SessionRead => {
  if (read.kind !== "snapshot") throw new TypeError("fixture: no Snapshot");
  const context: Record<string, unknown> = { ...read.snapshot.context };
  if (policy === null) delete context["autoplay"];
  else context["autoplay"] = { ...policy, counts: [...policy.counts] };
  return {
    kind: "snapshot",
    snapshot: {
      ...read.snapshot,
      context,
      ...(version === undefined ? {} : { version }),
    } as ValidSnapshotV2,
  };
};

/** The `se.snapshot/2` book vectors a run of autoplay shows. */
export type BookV2Vector =
  | "book-lifecycle-idle"
  | "book-lifecycle-starting-waiting"
  | "book-lifecycle-won";

/** A `se.snapshot/2` book vector stating `policy` (`null`: none). */
export const bookRead = (
  name: BookV2Vector = "book-lifecycle-idle",
  policy: AutoplayPolicy | null = AUTOPLAY_POLICY,
  version?: number,
): SessionRead => withAutoplay(v2Read(name), policy, version);

/**
 * The `se.snapshot/2` config vector at idle stating `policy`, its steps given
 * these option counts (RFC-010 D's strategy picker reads only those).
 */
export const configRead = (
  optionCounts: readonly number[],
  policy: AutoplayPolicy = AUTOPLAY_POLICY,
): SessionRead => {
  const read = withAutoplay(v2Read("config-lifecycle-idle"), policy);
  if (read.kind !== "snapshot") throw new TypeError("fixture: no Snapshot");
  const steps = optionCounts.map((optionCount, index) => ({
    index,
    optionCount,
    multiplier: 1.5,
  }));
  return {
    kind: "snapshot",
    snapshot: {
      ...read.snapshot,
      config: { ...read.snapshot.config, steps },
    } as ValidSnapshotV2,
  };
};
