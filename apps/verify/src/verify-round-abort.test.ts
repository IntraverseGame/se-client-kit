// The abort signal reaches `verifyRound` (V-5): an aborted run has no report, so
// no check is reported failed. The run has no request to end; it rejects when
// the abort lands before or during the recompute.

import { describe, expect, it, vi } from "vitest";

import type * as FairnessChecks from "./fairness-checks.ts";
import {
  at,
  configFor,
  evidenceOf,
  ROUND_ID,
  signatureVector,
  validSnapshot,
  withBlockValue,
} from "./fixtures/rounds.ts";
import { verifyRound } from "./verify-round.ts";

// Runs inside `checkCommitments`, the first await of the recompute; a test sets
// it to abort there. No timer is involved.
const hook = vi.hoisted(() => ({
  onCommitments: undefined as (() => void) | undefined,
}));

vi.mock("./fairness-checks.ts", async importOriginal => {
  const original = await importOriginal<typeof FairnessChecks>();
  return {
    ...original,
    checkCommitments: (
      ...args: Parameters<typeof original.checkCommitments>
    ) => {
      hook.onCommitments?.();
      return original.checkCommitments(...args);
    },
  };
});

const config = configFor(signatureVector("create-round-auth-accept").pinned);
const HASH = `0x${"cd".repeat(32)}`;

const ended = () => {
  const snapshot = validSnapshot("coinflip-active-ready-hash");
  snapshot["status"] = "won";
  at(snapshot, "proofs.randomnessProof")["roundSecret"] = HASH;
  at(snapshot, "proofs.fairnessProof")["seed"] = HASH;
  return evidenceOf(snapshot);
};

describe("verifyRound with an abort signal", () => {
  it("rejects when the abort lands during the recompute, with no report", async () => {
    const controller = new AbortController();
    let reached = false;
    hook.onCommitments = () => {
      reached = true;
      controller.abort();
    };
    try {
      await expect(
        verifyRound(
          config,
          withBlockValue(await ended(), HASH),
          ROUND_ID,
          controller.signal,
        ),
      ).rejects.toMatchObject({ name: "AbortError" });
    } finally {
      hook.onCommitments = undefined;
    }
    expect(reached).toBe(true);
  });

  it("rejects for a signal that is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      verifyRound(config, await ended(), ROUND_ID, controller.signal),
    ).rejects.toMatchObject({ name: "AbortError" });
  });
});
