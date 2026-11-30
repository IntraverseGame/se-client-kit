// The checks of V-12 over a round's fetched evidence, and the verdict the page
// shows (V-6 to V-8). Checks 1 to 4 live in `auth-checks.ts`, checks 5 and 7 in
// `fairness-run.ts` (keyed on the kernel version, V-12a), and check 6 reads
// the entropy chain by a quorum (`chain-read.ts`, D-1). A book round has
// checks of its own (`book-checks.ts`, V-19); a round started with a key
// delegation has check 9 (`key-delegation-check.ts`, V-22). The page
// recomputes: no value from the API stands as a result.

import {
  checkEntropyTarget,
  checkReadyEvidence,
  checkRoundId,
  checkSignature,
} from "./auth-checks.ts";
import { checkBlock } from "./block-check.ts";
import { verifyBookRound } from "./book-checks.ts";
import { type ChainReadDeps, throwIfAborted } from "./chain-read.ts";
import { type CheckResult, notChecked } from "./check-result.ts";
import type { VerifyConfig } from "./environment-config.ts";
import { recomputeFairness } from "./fairness-run.ts";
import { laterChecks } from "./later-checks.ts";
import { isOneStepTwoOptions, type RoundEvidence } from "./round-evidence.ts";
import {
  ENDED,
  failureVerdict,
  isKnownKernel,
  type RoundReport,
  unsignedOf,
  type Verdict,
  waitsForEnd,
} from "./round-report.ts";

/** The verdict from the checks (exported for its unit tests). */
export const verdictOf = (
  evidence: RoundEvidence,
  checks: readonly CheckResult[],
): Verdict => {
  const failure = failureVerdict(checks);
  if (failure !== undefined) return failure;
  if (evidence.closure !== undefined) {
    // A-5 (b): a voided or refused round will never be played, so it is not
    // "not ended" (no "check again").
    return { kind: "not-recomputable", reason: evidence.closure };
  }
  if (!isKnownKernel(evidence.kernelVersion)) {
    return { kind: "not-recomputable", reason: "unknown-kernel" };
  }
  if (!ENDED.has(evidence.status)) {
    return { kind: "not-recomputable", reason: "not-ended" };
  }
  // A-3 (specs/verify-page.md): an ended round of another shape than one step
  // of two options has no recomputed status or payout, so it never "matches".
  // They wait for the backend's multi-step payout schedule and status rule
  // (#290); until then such a round never matches.
  // A won or lost round whose check 5 or 7 did not run (a path too long to
  // derive) has nothing recomputed to match: never "matches" either.
  // Check 10 (V-23) is "not checked" until its items 5 to 9 are built, so it
  // does not turn the verdict into V-8 yet: only a mismatch of it does (the
  // failure above). The "matches" says so instead (V-6a): it is qualified
  // while the pick, or the cancel, is not authenticated by a signed action. A
  // later increment of #292 (owner: the kit) builds items 5 to 9 and then
  // requires check 10 to match here, as V-8 says.
  const unrun = checks.some(
    c => (c.id === 5 || c.id === 7) && c.status === "not-checked",
  );
  return isOneStepTwoOptions(evidence) &&
    (evidence.status === "canceled" || !unrun)
    ? { kind: "matches", unsigned: unsignedOf(evidence, checks) }
    : { kind: "not-recomputable", reason: "payout-not-recomputed" };
};

/**
 * Runs the checks of V-12 that apply to `evidence`, asked for as `asked`.
 * Checks 1 to 4 and 6 do not depend on the kernel version; 5 and 7 run for a
 * config round of a kernel version the page implements that has ended, of any
 * shape, and are otherwise shown as not checked, with the reason. When `signal`
 * aborts, the chain requests in flight end and the run rejects with an
 * `AbortError`: an aborted run has no report, not a failed check.
 */
export const verifyRound = async (
  deps: ChainReadDeps,
  config: VerifyConfig,
  evidence: RoundEvidence,
  asked: string,
  signal?: AbortSignal,
): Promise<RoundReport> => {
  // V-18: a body that carries `book` is a book round, with checks of its own.
  if (evidence.book !== undefined) {
    return verifyBookRound(
      deps,
      config,
      evidence,
      evidence.book,
      asked,
      signal,
    );
  }
  const signature = checkSignature(evidence, config);
  const block = await checkBlock(deps, config, evidence, signal);
  const runnable =
    isKnownKernel(evidence.kernelVersion) && ENDED.has(evidence.status);
  const [commitments, outcome] = runnable
    ? await recomputeFairness(evidence, block.agreed)
    : [
        notChecked(5, "It cannot be recomputed for this round."),
        notChecked(7, "It cannot be recomputed for this round."),
      ];
  // An abort that landed during the recompute is no report either.
  throwIfAborted(signal);
  const all = [
    checkRoundId(evidence, asked),
    checkEntropyTarget(evidence, config),
    signature.result,
    checkReadyEvidence(evidence, signature.created),
    commitments,
    block.result,
    outcome,
  ];
  const ended = ENDED.has(evidence.status);
  // Checks 9 and 10 (V-22, V-23) follow, each waiting as its own spec says.
  const checks = [
    ...(ended ? all : all.map(check => waitsForEnd(check))),
    ...laterChecks(evidence, config, signature.created, ended),
  ];
  return {
    roundId: asked,
    evidence,
    checks,
    verdict: verdictOf(evidence, checks),
  };
};
