// The checks of V-12 over a round's fetched evidence, and the verdict the page
// shows (V-6 to V-8). Checks 1 to 4 live in `auth-checks.ts`, checks 5 and 7 in
// `fairness-run.ts` (keyed on the kernel version, V-12a), and check 6 takes the
// block value stored with the round, which the page did not check against the
// chain (`block-check.ts`). A book round has checks of its own
// (`book-checks.ts`, V-19); a round started with a key delegation has check 9
// (`key-delegation-check.ts`, V-22). The page recomputes: no value from the API
// stands as a result.

import {
  checkEntropyTarget,
  checkReadyEvidence,
  checkRoundId,
  checkSignature,
} from "./auth-checks.ts";
import { checkStoredBlock } from "./block-check.ts";
import { verifyBookRound } from "./book-checks.ts";
import { throwIfAborted } from "./chain-read.ts";
import {
  blockWithReveals,
  type CheckResult,
  notChecked,
  STATUS_COMPARISON,
} from "./check-result.ts";
import type { VerifyConfig } from "./environment-config.ts";
import { recomputeFairness } from "./fairness-run.ts";
import { laterChecks } from "./later-checks.ts";
import { isOneStepTwoOptions, type RoundEvidence } from "./round-evidence.ts";
import {
  blockUnrun,
  ENDED,
  failureVerdict,
  isKnownKernel,
  type RoundReport,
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
  // V-23: an ended config round whose signed actions were not checked in full
  // has no path fixed by what the key signed, so it never "matches" and is not
  // a payout question yet (the path is what its payout would be computed over).
  if (checks.find(c => c.id === 10)?.status !== "matches") {
    return { kind: "not-recomputable", reason: "actions-not-checked" };
  }
  // A-3 (specs/verify-page.md): a round of another shape than one step of two
  // options "matches" only when check 7 recomputed its status over the signed
  // path, which it shows as a `status` comparison (V-12 item 7, #290); an end
  // the vectors and the document do not cover has none and is
  // `payout-not-recomputed`.
  // A won or lost round whose check 5 or 7 did not run (a path too long to
  // derive) has nothing recomputed to match: never "matches" either.
  const unrun = checks.some(
    c => (c.id === 5 || c.id === 7) && c.status === "not-checked",
  );
  const recomputed = checks
    .find(c => c.id === 7)
    ?.comparisons.some(c => c.name === STATUS_COMPARISON);
  return recomputed === true ||
    (isOneStepTwoOptions(evidence) &&
      (evidence.status === "canceled" || !unrun))
    ? { kind: "matches", ...blockUnrun(checks) }
    : { kind: "not-recomputable", reason: "payout-not-recomputed" };
};

/**
 * Runs the checks of V-12 that apply to `evidence`, asked for as `asked`.
 * Checks 1 to 4 and 6 do not depend on the kernel version; 5 and 7 run for a
 * config round of a kernel version the page implements that has ended, of any
 * shape, and are otherwise shown as not checked, with the reason. When `signal`
 * aborts, the run rejects with an `AbortError`: an aborted run has no report,
 * not a failed check.
 */
export const verifyRound = async (
  config: VerifyConfig,
  evidence: RoundEvidence,
  asked: string,
  signal?: AbortSignal,
): Promise<RoundReport> => {
  // V-18: a body that carries `book` is a book round, with checks of its own.
  if (evidence.book !== undefined) {
    return verifyBookRound(config, evidence, evidence.book, asked, signal);
  }
  const signature = checkSignature(evidence, config);
  const block = checkStoredBlock(
    evidence.createRoundAuth?.entropyChainId,
    evidence.randomnessProof,
  );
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
    checkEntropyTarget(evidence),
    signature.result,
    checkReadyEvidence(evidence, signature.created),
    commitments,
    blockWithReveals(block.result, commitments, block.agreed),
    outcome,
  ];
  const ended = ENDED.has(evidence.status);
  // Checks 9 and 10 (V-22, V-23) follow, each waiting as its own spec says.
  const checks = [
    ...(ended ? all : all.map(check => waitsForEnd(check))),
    ...laterChecks(evidence, config, signature.created, ended, outcome),
  ];
  return {
    roundId: asked,
    evidence,
    checks,
    verdict: verdictOf(evidence, checks),
  };
};
