// VT-2 (specs/verify-page.md): checks 5 and 7 of a config round of any shape,
// through the page's own code (`recomputeFairness`, `compareLosers`,
// `verdictOf`) over rounds built from the kernel's public vectors:
// `kernel/public/v1/derive` (every vector: the terms, the path, and each step's
// losers), with the reveals of `kernel/public/v1/seed/reference` and
// `kernel/public/v1/round-secret-hash/reference` for the vectors whose seed is
// that one (no other seed of `derive` has a block value and a secret in the
// vendored sets, so those are replayed from the seed through `compareLosers`).
// The `[3, 3, 4]` round's glue (its checks around the vectors' values) is
// written by this page, not a vendored vector.

import { describe, expect, it } from "vitest";

import { type CheckResult, notChecked } from "./check-result.ts";
import { recomputeFairness } from "./fairness-run.ts";
import {
  expectedNodes,
  expectedSteps,
  field,
  type KernelVector,
  termsNodes,
  vectorsOf,
} from "./fixtures/kernel-vectors.ts";
import {
  BLOCK_VALUE,
  hash,
  ROUND_SECRET,
  ROUND_SECRET_HASH,
  SEED,
  SEED_HASH,
  vector as vectorByName,
} from "./fixtures/reference-reveals.ts";
import { bytesFromHex, type Hash32 } from "./hex.ts";
import { kernelFor } from "./kernels.ts";
import type { RoundEvidence, StepEvidence } from "./round-evidence.ts";
import { compareLosers, type PlayedStep } from "./seed-outcome-check.ts";
import { verdictOf } from "./verify-round.ts";

const deriveSet = vectorsOf("derive");
const withReferenceSeed = deriveSet.filter(
  v => field(v.input, "seed", v.id) === SEED.slice(2),
);

/** An ended round over the vector's terms and the path it derives. */
const roundOf = (
  source: KernelVector,
  seed: Hash32,
  change: Partial<RoundEvidence> = {},
): RoundEvidence => {
  const terms = termsNodes(source);
  const nodes = expectedNodes(source);
  const steps: StepEvidence[] = expectedSteps(source).map((step, j) => ({
    node: nodes[j] ?? -1,
    optionCount: terms[nodes[j] ?? -1]?.options ?? -1,
    selectedIndex: 0,
    losers: step.losers,
  }));
  return {
    roundId: "01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c0d",
    kernelVersion: 1,
    status: "won",
    shape: [],
    terms,
    steps,
    actions: [],
    randomnessProof: {
      source: "ethereum:block",
      blockNumber: 1n,
      roundSecretHash: ROUND_SECRET_HASH,
      roundSecret: ROUND_SECRET,
    },
    fairnessProof: { seedHash: SEED_HASH, seed },
    ...change,
  };
};

/** The page's own view of a round's path: each step's `(n, k)` and losers. */
const playedOf = (evidence: RoundEvidence): PlayedStep[] =>
  evidence.steps.map(step => ({
    n: step.optionCount,
    k: evidence.terms[step.node]?.losers ?? -1,
    losers: step.losers,
  }));

const KERNEL = kernelFor(1);
const names = (check: CheckResult): string[] =>
  check.comparisons.map(c => c.name);
const failedNames = (check: CheckResult): string[] =>
  check.comparisons.filter(c => !c.matches).map(c => c.name);
/** What check 7 shows as each step's recomputed losers. */
const shownLosers = (source: KernelVector): string[] =>
  expectedSteps(source).map(step =>
    step.losers.length === 0 ? "none" : step.losers.join(", "),
  );

const ok = (id: CheckResult["id"]): CheckResult => ({
  id,
  title: "x",
  status: "matches",
  comparisons: [],
});

const verdict = async (evidence: RoundEvidence) => {
  const [five, seven] = await recomputeFairness(evidence, BLOCK_VALUE);
  return verdictOf(evidence, [ok(1), ok(2), ok(3), ok(4), five, ok(6), seven]);
};

/** Checks 1 to 7, matching, but for check `id`, which did not run. */
const withUnrun = (id: 5 | 7): CheckResult[] =>
  ([1, 2, 3, 4, 5, 6, 7] as const).map(n =>
    n === id ? notChecked(id, "n") : ok(n),
  );

describe("kernel/public/v1/derive through the page", () => {
  it("has 9 vectors, 7 of them under the reference seed", () => {
    expect(deriveSet).toHaveLength(9);
    expect(withReferenceSeed).toHaveLength(7);
    expect(withReferenceSeed.map(v => v.id)).toContain(
      "kernel/public/v1/derive/board-3-3-4",
    );
  });

  it.each(deriveSet.map(v => [v.id, v]))(
    "%s: each step's losers, compared with the replay's",
    (_, derived) => {
      const hex = field(derived.input, "seed", derived.id);
      const seed = bytesFromHex(hex);
      const played = playedOf(roundOf(derived, hash(hex)));
      const { comparisons, values } = compareLosers(
        KERNEL as NonNullable<typeof KERNEL>,
        seed as Uint8Array,
        played,
        false,
      );
      expect(comparisons.every(c => c.matches)).toBe(true);
      expect(comparisons).toHaveLength(played.length);
      expect(Object.keys(values)).toHaveLength(played.length + 1);
    },
  );

  it.each(withReferenceSeed.map(v => [v.id, v]))(
    "%s: checks 5 and 7 match for the reference reveals, with the status and the payout not recomputed",
    async (_, derived) => {
      const evidence = roundOf(derived, SEED);
      const [five, seven] = await recomputeFairness(evidence, BLOCK_VALUE);
      expect(five.status).toBe("matches");
      expect(seven.status).toBe("matches");
      expect(names(seven)).toEqual([
        "seed",
        ...evidence.steps.map((_step, j) => `step ${String(j + 1)} losers`),
      ]);
      expect(seven.note).toMatch(/not recomputed for this shape \(#290\)/u);
      expect(seven.details?.slice(1).map(d => d.value)).toEqual(
        shownLosers(derived),
      );
    },
  );
});

describe("a Cash or Crash round [3, 3, 4] (glue written by this page)", () => {
  const board = vectorByName("derive", "derive/board-3-3-4");
  const round = roundOf(board, SEED);
  const [first, ...rest] = round.steps;
  it("plays its three steps and never reads as matching", async () => {
    expect(round.steps.map(s => s.losers)).toEqual([[2], [0], [1]]);
    expect(await verdict(round)).toEqual({
      kind: "not-recomputable",
      reason: "payout-not-recomputed",
    });
  });

  it.each(["lost", "canceled"] as const)(
    "never reads as matching when it is %s",
    async status => {
      expect(await verdict({ ...round, status })).toEqual({
        kind: "not-recomputable",
        reason: "payout-not-recomputed",
      });
    },
  );

  it("is not ended, or of an unknown kernel, before its shape", async () => {
    expect(await verdict({ ...round, status: "active" })).toEqual({
      kind: "not-recomputable",
      reason: "not-ended",
    });
    expect(await verdict({ ...round, kernelVersion: 2 })).toEqual({
      kind: "not-recomputable",
      reason: "unknown-kernel",
    });
  });

  it("fails check 7 for a step whose losers are not the derived ones", async () => {
    const tampered = {
      ...round,
      steps: [{ ...(first as StepEvidence), losers: [0] }, ...rest],
    };
    const [five, seven] = await recomputeFairness(tampered, BLOCK_VALUE);
    expect(five.status).toBe("matches");
    expect(seven.status).toBe("mismatch");
    expect(failedNames(seven)).toEqual(["step 1 losers"]);
    expect(await verdict(tampered)).toEqual({
      kind: "mismatch",
      failed: [7],
    });
  });

  it("fails a seed that does not follow from block N and the secret", async () => {
    const [five, seven] = await recomputeFairness(
      roundOf(board, hash(SEED.slice(2).replace(/.$/u, "0"))),
      BLOCK_VALUE,
    );
    expect(five.status).toBe("mismatch");
    expect(failedNames(seven)).toEqual(["seed"]);
  });

  it("derives nothing for a canceled one-step round whose replay played no step", async () => {
    const canceled = {
      ...round,
      status: "canceled" as const,
      terms: [{ options: 2, losers: 1, next: [] }],
      steps: [],
    };
    const [, seven] = await recomputeFairness(canceled, BLOCK_VALUE);
    expect(seven.status).toBe("matches");
    expect(JSON.stringify(seven)).not.toContain("step 1");
  });

  it("is not checked for a path too long to derive, with check 5 still run", async () => {
    const long = {
      ...round,
      steps: Array.from({ length: 1001 }, () => first as StepEvidence),
    };
    const [five, seven] = await recomputeFairness(long, BLOCK_VALUE);
    expect(five.status).toBe("matches");
    expect(seven).toEqual(
      notChecked(7, "The played path is too long for this page to derive."),
    );
  });

  it("never reads as matching a one-step, two-option round whose path is too long to derive", async () => {
    const coinFlip = {
      ...round,
      terms: [{ options: 2, losers: 1, next: [] }],
      steps: Array.from({ length: 1001 }, () => ({
        node: 0,
        optionCount: 2,
        selectedIndex: 0,
        losers: [1],
      })),
    };
    const [, seven] = await recomputeFairness(coinFlip, BLOCK_VALUE);
    expect(seven.status).toBe("not-checked");
    expect(await verdict(coinFlip)).toEqual({
      kind: "not-recomputable",
      reason: "payout-not-recomputed",
    });
  });

  it.each([5, 7] as const)(
    "never matches an ended won round whose check %i did not run",
    id => {
      const checks = withUnrun(id);
      expect(
        verdictOf(
          { ...round, terms: [{ options: 2, losers: 1, next: [] }] },
          checks,
        ),
      ).toEqual({
        kind: "not-recomputable",
        reason: "payout-not-recomputed",
      });
    },
  );

  it("refuses, as a mismatch, a step whose node the terms lack", async () => {
    const lost = { ...round, steps: [{ ...(first as StepEvidence), node: 9 }] };
    const [, seven] = await recomputeFairness(lost, BLOCK_VALUE);
    expect(seven.status).toBe("mismatch");
    expect(seven.note).toMatch(/k-out-of-range/u);
  });
});
