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
  /** The newest version of the round's Snapshots read so far (W-16). */
  newest: number;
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

/** `true` once the round is over (W-87's reveal is in the Snapshot). */
export const over = (c: SeededCore): boolean => isRoundOver(c.latest);

export const verdictOf = (c: SeededCore): FlowVerdict => {
  if (c.failure !== undefined) {
    return Object.freeze({
      state: "failed",
      shown: "verification-failed",
      failure: "player-seed",
      seededFailure: c.failure,
    });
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
    ...(over(c) || failed(c)
      ? {
          seed: Object.freeze({
            typed: c.options.seed.typed,
            fresh: c.options.seed.fresh,
          }),
        }
      : {}),
    revealChecked: c.revealChecked,
  });
