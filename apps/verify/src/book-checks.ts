// The checks of a book round (specs/verify-page.md, V-18 to V-20), numbered as
// a config round's (V-12): 1 (the round id), 5 (the round secret's commitment),
// 6 (block N, from its stored value), 7 (the seed), and 8 (the draw) are
// recomputed; 2 to 4 do not apply (a book round has no signed creation
// authorization and no ready evidence). Check 8 recomputes the table's
// commitment and the drawn row from `book.table` and the seed; it is not
// checked when the body carries no table (more than 250,000 rows come with
// their commitments only). The API's recorded row and its own redraw
// (`recomputed.draw`) are compared with each other only, never trusted.
// Check 8 also compares the round's payout and its won or lost label with what
// the redrawn row gives (#291), so an ended `won` or `lost` round reaches
// `matches` when all of its checks ran and matched; it is V-8's book reason
// while any check is not checked (V-20).

import { checkStoredBlock } from "./block-check.ts";
import {
  checkDraw,
  CANNOT_RECOMPUTE,
  missing,
  presence,
} from "./book-draw-check.ts";
import {
  checkBookCommitments,
  checkSeed,
  type SeedEvidence,
} from "./book-fairness.ts";
import { throwIfAborted } from "./chain-read.ts";
import {
  adding,
  type CheckResult,
  compare,
  blockWithReveals,
  noReveals,
  notApplicable,
  notChecked,
  settled,
} from "./check-result.ts";
import type { VerifyConfig } from "./environment-config.ts";
import type { BookEvidence, RoundEvidence } from "./round-evidence.ts";
import {
  blockUnrun,
  ENDED,
  failureVerdict,
  fromKernel,
  isKnownKernel,
  type RoundReport,
  type Verdict,
  waitsForEnd,
} from "./round-report.ts";
import {
  isSignedStartRound,
  noStart,
  secretHashItem,
} from "./signed-start-check.ts";
import { checkSignedStart } from "./start-signature-check.ts";

type Hash32 = SeedEvidence["blockValue"];

const NO_AUTH =
  "A book round has no signed creation authorization in the verify API's document, so nothing signed binds its commitment and block N before block N existed (shown under what this page does not check).";

const SEED_TITLE = "Seed";

/** Check 1: the body's round id is the one asked for; no `newRound` half. */
const checkBookRoundId = (
  evidence: RoundEvidence,
  asked: string,
): CheckResult =>
  settled(1, [compare("roundId", asked, evidence.roundId)], {
    note: "A book round has no newRound: its bytes32 half does not apply.",
  });

/**
 * Checks 5 and 7 of an ended book round, under its kernel version; `start` is a
 * signed-start round's, for its book seed (V-24).
 */
const recomputeBook = async (
  evidence: RoundEvidence,
  book: BookEvidence,
  agreed: Hash32 | undefined,
  start: SeedEvidence["start"],
): Promise<[CheckResult, CheckResult]> => {
  const proof = evidence.randomnessProof;
  const roundSecret = proof?.roundSecret as Hash32 | undefined;
  const seed = book.seed as Hash32 | undefined;
  if (
    evidence.status === "canceled" &&
    roundSecret === undefined &&
    seed === undefined
  ) {
    const [five, seven] = noReveals();
    return [five, { ...seven, title: SEED_TITLE }];
  }
  const version = evidence.kernelVersion;
  // The seed's commitment applies only when the body carries a `seedHash`.
  const seedHash = evidence.fairnessProof?.seedHash as Hash32 | undefined;
  const commitments =
    missing(5, [
      presence("randomnessProof.roundSecretHash", proof?.roundSecretHash),
      presence("reveal.roundSecret", roundSecret),
      ...(seedHash === undefined ? [] : [presence("reveal.seed", seed)]),
    ]) ??
    fromKernel(
      5,
      await checkBookCommitments(version, {
        roundSecretHash: proof?.roundSecretHash as Hash32,
        roundSecret: roundSecret as Hash32,
        ...(seedHash === undefined || seed === undefined
          ? {}
          : { seedCommitment: { seedHash, seed } }),
      }),
    );
  const seedCheck =
    missing(7, [
      presence("reveal.roundSecret", roundSecret),
      presence("reveal.seed", seed),
    ]) ??
    (agreed === undefined
      ? notChecked(7, "It needs block N's hash (check 6).")
      : fromKernel(
          7,
          await checkSeed(version, {
            blockValue: agreed,
            roundSecret: roundSecret as Hash32,
            seed: seed as Hash32,
            ...(start === undefined ? {} : { start }),
          }),
        ));
  return [commitments, { ...seedCheck, title: SEED_TITLE }];
};

/**
 * The verdict of a book round (V-20): a failed check first (V-7); then voided
 * or refused, an unknown kernel version, and a round that has not ended, as for
 * a config round (V-8); then `canceled` matches, qualified as unsigned (V-6a),
 * and an ended `won` or `lost` round matches when no check is "not checked"
 * (check 8 compared its payout and label), and is V-8's book reason otherwise
 * (#291).
 */
export const bookVerdictOf = (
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
  // A book round has no signed action to authenticate its cancel (V-6a).
  if (evidence.status === "canceled") {
    return { kind: "matches", unsigned: "cancel", ...blockUnrun(checks) };
  }
  return checks.find(c => c.id === 8)?.status === "not-checked"
    ? { kind: "not-recomputable", reason: "book-payout" }
    : { kind: "matches", ...blockUnrun(checks) };
};

/**
 * Runs a book round's checks (V-19) over `evidence`, asked for as `asked`.
 * Checks 5 and 7 run only for an ended round of a kernel version the page
 * implements, and check 5 also for a voided or refused signed-start round that
 * reveals its secret. A signed-start round (V-24) takes its signed `blockhash`
 * as check 6's stored value, takes its book seed in check 7, compares its
 * signed `secretHash` in check 5, and has check 11, its signed start. When
 * `signal` aborts, the run rejects with an `AbortError`: an aborted run has no
 * report.
 */
export const verifyBookRound = async (
  config: VerifyConfig,
  evidence: RoundEvidence,
  book: BookEvidence,
  asked: string,
  signal?: AbortSignal,
): Promise<RoundReport> => {
  const signedStart = isSignedStartRound(evidence);
  const start = evidence.signedStart?.playerStart;
  const block = signedStart
    ? start === undefined
      ? { agreed: undefined, result: noStart(6) }
      : checkStoredBlock(book.entropyChainId, {
          blockNumber: BigInt(start.slot),
          blockValue: start.blockhash,
        })
    : checkStoredBlock(book.entropyChainId, evidence.randomnessProof);
  const ended = ENDED.has(evidence.status);
  // The engine reveals a signed-start round's secret on a void too (V-24).
  const revealed =
    signedStart &&
    evidence.closure !== undefined &&
    evidence.randomnessProof?.roundSecret !== undefined;
  const runnable = isKnownKernel(evidence.kernelVersion) && (ended || revealed);

  const [commitments, seed] = runnable
    ? await recomputeBook(
        evidence,
        book,
        block.agreed,
        start && { roundId: asked, clientSeed: start.clientSeed },
      )
    : [
        notChecked(5, CANNOT_RECOMPUTE),
        { ...notChecked(7, CANNOT_RECOMPUTE), title: SEED_TITLE },
      ];
  const draw = await checkDraw(evidence, book, signal);
  // An abort that landed during the recompute is no report either.
  throwIfAborted(signal);
  const all = [
    checkBookRoundId(evidence, asked),
    notApplicable(2, NO_AUTH),
    notApplicable(3, NO_AUTH),
    notApplicable(
      4,
      "A book round has no ready evidence (readyHash) in the verify API's document.",
    ),
    start === undefined
      ? commitments
      : adding(commitments, [secretHashItem(evidence, start)]),
    blockWithReveals(block.result, commitments, block.agreed),
    signedStart && start === undefined
      ? { ...noStart(7), title: SEED_TITLE }
      : ended
        ? seed
        : { ...notChecked(7, CANNOT_RECOMPUTE), title: SEED_TITLE },
    draw,
    ...(signedStart ? [checkSignedStart(config, evidence, book, asked)] : []),
  ];
  const checks = ENDED.has(evidence.status)
    ? all
    : all.map(check => waitsForEnd(check));
  return {
    roundId: asked,
    evidence,
    checks,
    verdict: bookVerdictOf(evidence, checks),
  };
};
