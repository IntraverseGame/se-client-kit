// The public API, listed by name: nothing else in `src/` is public.

export {
  type AmountOrder,
  type AmountValue,
  compareAmounts,
  parseBaseUnits,
} from "./amount.ts";
export {
  checkPlayProblemBounds,
  checkSnapshotBounds,
  EVENT_DATA_MAX_DEPTH,
  EVENT_DATA_MAX_VALUES,
  MAX_OPTION_COUNT,
  PROBLEM_LIMITS,
} from "./bounds.ts";
export type { ValidationIssue } from "./evaluator/evaluator.ts";
export {
  type ActiveSnapshot,
  type CanceledSnapshot,
  type IdleSnapshot,
  isPlaybackPresentation,
  isStepsPresentation,
  type LostSnapshot,
  type NonRetryableProblem,
  type PlaybackPresentation,
  type ResolvingSnapshot,
  type RetryableErrorCode,
  type RetryableProblem,
  type RoundActiveProblem,
  type StartingSnapshot,
  type StepsPresentation,
  type ValidPlayProblem,
  type ValidSnapshot,
  type WonSnapshot,
} from "./narrowing.ts";
export {
  type CommittedRound,
  type ActiveSnapshotV2,
  type CanceledSnapshotV2,
  type IdleSnapshotV2,
  type LostSnapshotV2,
  type ResolvingSnapshotV2,
  type RoundActiveProblemV2,
  type StartingSnapshotV2,
  type ValidPlayProblemV2,
  type ValidSnapshotV2,
  type WonSnapshotV2,
  acceptedReceipt,
  commitmentOf,
  hasCommitment,
  isAcceptedStart,
  isNewDrawRound,
  isNewRound,
  openingRecordOf,
  seedHashOf,
} from "./narrowing-v2.ts";
export {
  type ValidationResult,
  validateAmountRequest,
  validateAnyPlayProblem,
  validateAnySnapshot,
  validatePlayProblem,
  validateSnapshot,
  validateSnapshotV2,
} from "./validate.ts";
