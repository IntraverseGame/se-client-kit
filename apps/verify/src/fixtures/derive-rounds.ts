// Test-only: an ended round over the terms and the path of a vendored
// `kernel/public/v1/derive` vector, with the reveals of the kernel's reference
// vectors, as the evidence the page's checks 5 and 7 take.

import type { Hash32 } from "../hex.ts";
import { kernelFor } from "../kernels.ts";
import type { RoundEvidence, StepEvidence } from "../round-evidence.ts";
import {
  expectedNodes,
  expectedSteps,
  type KernelVector,
  termsNodes,
} from "./kernel-vectors.ts";
import {
  ROUND_SECRET,
  ROUND_SECRET_HASH,
  SEED_HASH,
} from "./reference-reveals.ts";

/** The fairness kernel the tests recompute with, version 1. */
export const KERNEL = kernelFor(1);

/** An ended round over the vector's terms and the path it derives. */
export const roundOf = (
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
    hasReplay: true,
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
