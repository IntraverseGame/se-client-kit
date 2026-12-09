// The operator's autoplay policy the fake Play API serves (W-61): the
// `context.autoplay` of the vendored `snapshot-v2/valid/context-autoplay-book`
// vector, read at run time, never copied by hand. The player-seed engine lays
// it over every `se.snapshot/2` document it shows (`shapeSnapshots`); without
// it the engine's Snapshots state no policy, and autoplay is off.

import { snapshotV2Input } from "./vectors.ts";

/** The policy's members, as the vendored schema states them. */
export type AutoplayPolicyWire = {
  readonly counts: readonly number[];
  readonly minIntervalMs: number;
  readonly requireLossLimit: boolean;
};

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The vendored book vector's policy. */
export const vectorPolicy = (): AutoplayPolicyWire => {
  const context = snapshotV2Input("context-autoplay-book")["context"];
  const policy = isRecord(context) ? context["autoplay"] : undefined;
  if (
    !isRecord(policy) ||
    !Array.isArray(policy["counts"]) ||
    typeof policy["minIntervalMs"] !== "number" ||
    typeof policy["requireLossLimit"] !== "boolean"
  ) {
    throw new Error("context-autoplay-book states no autoplay policy");
  }
  return {
    counts: (policy["counts"] as unknown[]).map(Number),
    minIntervalMs: policy["minIntervalMs"],
    requireLossLimit: policy["requireLossLimit"],
  };
};

/** The engine's `shapeSnapshots` edit that states `policy` in every Snapshot. */
export const statingPolicy =
  (policy: AutoplayPolicyWire) =>
  (document: Record<string, unknown>): void => {
    const context = isRecord(document["context"]) ? document["context"] : {};
    document["context"] = {
      ...context,
      autoplay: { ...policy, counts: [...policy.counts] },
    };
  };
