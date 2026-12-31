// The state of one player-seed round, shared by the modules that read
// Snapshots in (seeded-take.ts), run the start (seeded-run.ts), and assemble
// the round (seeded-round.ts) (W-82 to W-88). One mutable record, owned by the
// round and never handed out: what the session sees is `verdictOf` and
// `seededOf`.

import type { Bytes32 } from "@intraverse/se-client-signing";
import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import type { CheckedCommitment, GameKind } from "./seeded-checks.ts";
import type { StartProblem } from "./seeded-delivery.ts";
import type { SeededRoundOptions } from "./seeded-options.ts";
import type { CheckedReceipt } from "./seeded-receipt.ts";
import { type AnswerResult, disagreementOf } from "./seeded-result.ts";
import type {
  SeededFailure,
  SeededRefusal,
  SeededStage,
  SeededState,
} from "./seeded-types.ts";
import type { FlowVerdict } from "./session-round.ts";
import { isRoundOver } from "./snapshot-reading.ts";

export type SeededCore = {
  readonly options: SeededRoundOptions;
  readonly roundId: string;
  readonly round: Bytes32;
  readonly kind: GameKind;
  latest: ValidSnapshotV2;
  stage: SeededStage;
  commitment?: CheckedCommitment;
  receipt?: CheckedReceipt;
  startHash?: Bytes32;
  refusal?: SeededRefusal;
  failure?: SeededFailure;
  problem?: StartProblem;
  revealChecked: boolean;
  signer?: ReturnType<SeededRoundOptions["session"]["openRound"]>;
  transcriptRoot?: Parameters<
    SeededRoundOptions["session"]["openRound"]
  >[0]["initial"];
  /** The `seedHash` `T_0` was made from: every Snapshot must repeat it. */
  seedHash?: Bytes32;
  /** The board was opened from the start's answer (W-86); read since or not. */
  board?: "unread" | "read";
  /** The newest version of the round's Snapshots read so far (W-16). */
  newest: number;
  /**
   * A book round's result from its start's answer (W-86): set once the receipt
   * accepted the start and the answer's `draw` and `payout` passed
   * `validateStartResult`. The round is over for the Wrapper from then on.
   */
  result?: AnswerResult;
  /** `true` once a `won` or `lost` Snapshot was checked against `result`. */
  agreementChecked: boolean;
};

export const failed = (c: SeededCore): boolean => c.failure !== undefined;

/** The failed-round state (W-88): no more signing, one report. */
export const fail = (c: SeededCore, reason: SeededFailure): void => {
  if (failed(c)) return;
  c.failure = reason;
  c.stage = "failed";
  c.signer?.fail();
  c.options.onFailed({ roundId: c.roundId, failure: reason });
};

/** Writes to the evidence store; a store that refuses fails the round. */
export const stored = (
  c: SeededCore,
  patch: Parameters<SeededRoundOptions["store"]["update"]>[1],
): boolean => {
  if (c.options.store.update(c.options.evidenceId, patch)) return true;
  fail(c, { check: "evidence" });
  return false;
};

/**
 * `true` once the round's latest Snapshot shows it over (W-87's reveal is in
 * it): `isRoundOver`, a check of a Snapshot alone.
 */
export const snapshotOver = (c: SeededCore): boolean => isRoundOver(c.latest);

/**
 * The shell's own `over()` (W-35, W-86): the latest Snapshot shows the round
 * over, or a book start's answer gave its result. The next bet does not wait
 * for the Snapshot read.
 */
export const over = (c: SeededCore): boolean =>
  snapshotOver(c) || c.result !== undefined;

export const verdictOf = (c: SeededCore): FlowVerdict => {
  if (c.failure !== undefined) {
    return Object.freeze({ state: "failed", seededFailure: c.failure });
  }
  return Object.freeze({
    state:
      c.stage === "started" && (c.kind === "book" || c.signer !== undefined)
        ? "ready"
        : "checking",
  });
};

export const seededOf = (c: SeededCore): SeededState =>
  Object.freeze({
    ruleSet: "player-seed",
    kind: c.kind,
    stage: c.stage,
    ...(c.commitment === undefined ? {} : { deadline: c.commitment.deadline }),
    ...(c.receipt === undefined
      ? {}
      : {
          receipt: Object.freeze({
            result: c.receipt.message.result,
            receivedAt: Number(c.receipt.message.receivedAt),
          }),
        }),
    ...(c.refusal === undefined ? {} : { refusal: c.refusal }),
    ...(c.failure === undefined ? {} : { failure: c.failure }),
    ...(c.problem === undefined ? {} : { problem: c.problem }),
    // The seed parts once a Snapshot shows the round over (W-83), so the
    // receipt reads "Checking…" until that read lands (W-59, W-86).
    ...(snapshotOver(c) || failed(c)
      ? {
          seed: Object.freeze({
            typed: c.options.seed.typed,
            fresh: c.options.seed.fresh,
          }),
        }
      : {}),
    revealChecked: c.revealChecked,
  });

// W-87: a book round whose result came from the start's answer (W-86) checks
// the first Snapshot whose status is `won` or `lost` against it, once. A read
// still at `starting` is not a mismatch: a later read decides.
export const checkAgreement = (
  c: SeededCore,
  snapshot: ValidSnapshotV2,
): void => {
  const { result } = c;
  if (
    result === undefined ||
    c.agreementChecked ||
    failed(c) ||
    (snapshot.status !== "won" && snapshot.status !== "lost")
  ) {
    return;
  }
  c.agreementChecked = true;
  const reason = disagreementOf(result, snapshot);
  if (reason !== undefined) fail(c, { check: "agreement", reason });
};
