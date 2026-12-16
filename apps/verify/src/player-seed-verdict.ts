// The verdict of a `player-seed` round (V-6 to V-8, V-37, V-38).

import type { CheckId, CheckResult } from "./check-result.ts";
import { isOneStepTwoOptions, type RoundEvidence } from "./round-evidence.ts";
import {
  ENDED,
  failureVerdict,
  isKnownKernel,
  type Verdict,
} from "./round-report.ts";

/** The checks whose result a matching round needs: none may be "not checked". */
const NEEDED: readonly CheckId[] = [12, 16, 17];

/** The checks that qualify a "matches": the ones a player's side could not run. */
const QUALIFYING: readonly CheckId[] = [14, 19, 20];

/**
 * The verdict of a `player-seed` round: a failed check first (V-7); then a
 * voided or refused round, an unknown kernel version, a round that has not
 * ended (V-8); then a result that was not recomputed. A match names the checks
 * that could not be run, when there are some (V-38: without the player's
 * evidence, or without a record read).
 */
export const playerSeedVerdictOf = (
  evidence: RoundEvidence,
  checks: readonly CheckResult[],
): Verdict => {
  const failure = failureVerdict(checks);
  if (failure !== undefined) return failure;
  if (evidence.closure !== undefined) {
    return { kind: "not-recomputable", reason: evidence.closure };
  }
  if (!isKnownKernel(evidence.kernelVersion)) {
    return { kind: "not-recomputable", reason: "unknown-kernel" };
  }
  if (!ENDED.has(evidence.status)) {
    return { kind: "not-recomputable", reason: "not-ended" };
  }
  const status = (id: CheckId): CheckResult["status"] | undefined =>
    checks.find(c => c.id === id)?.status;
  if (NEEDED.some(id => status(id) === "not-checked")) {
    return { kind: "not-recomputable", reason: "player-seed-result" };
  }
  // Without the player's evidence, check 14 ran on the engine's copy only.
  const noCopy = status(19) === "not-checked";
  // A demo round has no record to read: check 20 does not qualify it.
  const unrun = QUALIFYING.filter(
    id =>
      (status(id) === "not-checked" &&
        !(id === 20 && evidence.demo === true)) ||
      (id === 14 && noCopy),
  );
  const qualified = unrun.length === 0 ? {} : { unrun };
  if (evidence.book !== undefined) {
    return evidence.status === "canceled"
      ? { kind: "matches", unsigned: "cancel", ...qualified }
      : { kind: "matches", ...qualified };
  }
  // A config round: its signed actions fix the path, and its status and payout
  // are recomputed for a shape the vendored payout vectors cover (V-8, #290).
  if (status(10) !== "matches") {
    return { kind: "not-recomputable", reason: "actions-not-checked" };
  }
  const recomputed = checks
    .find(c => c.id === 17)
    ?.comparisons.some(c => c.name === "status");
  return recomputed === true || isOneStepTwoOptions(evidence)
    ? { kind: "matches", ...qualified }
    : { kind: "not-recomputable", reason: "payout-not-recomputed" };
};
