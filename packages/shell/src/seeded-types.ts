// What the UI may know of a `player-seed` round (W-82 to W-88): read-only
// values, none of them a secret. The seed parts are the player's own and are
// given only once the round is over (W-83).

import type { Bytes32, StartResult } from "@intraverse/se-client-signing";

import type { CommitmentFailure, GameKind } from "./seeded-checks.ts";
import type { StartProblem } from "./seeded-delivery.ts";
import type { RevealFailure } from "./seeded-receipt.ts";
import type { AgreementFailure } from "./seeded-result.ts";

/** Which check put the page in the failed-round state (W-88), and why. */
export type SeededFailure =
  /** W-84: the commitment was refused; no start was signed. */
  | { readonly check: "commitment"; readonly reason: CommitmentFailure }
  /**
   * W-86: the engine's own signed receipt contradicts the start the shell sent
   * (seed mismatch, second start, or not open in time).
   */
  | { readonly check: "receipt"; readonly result: StartResult }
  /** W-87: the revealed `s` or the round seed does not match. */
  | { readonly check: "reveal"; readonly reason: RevealFailure }
  /**
   * W-87: a book round's first `won` or `lost` Snapshot differs from the result
   * the start's answer gave (W-86): its payout's value or currency, or its
   * draw's `index`.
   */
  | { readonly check: "agreement"; readonly reason: AgreementFailure }
  /**
   * The evidence store refused a write the order of W-85 needs, so nothing more
   * is signed or sent. Not a check of the engine's: the operator channel is not
   * told.
   */
  | { readonly check: "evidence" };

/** Why a round is in the refused state (W-86). */
export type SeededRefusal =
  /**
   * The start did not arrive in time: the round is cancelled, the stake
   * returned.
   */
  "late";

export type SeededStage =
  /** The bet is answered; the engine's commitment is not in yet. */
  | "awaiting-commitment"
  /** The commitment passed; the start is being signed and sent. */
  | "starting"
  /** The engine's receipt accepted the start: the round runs. */
  | "started"
  | "refused"
  | "failed";

/**
 * A `player-seed` round's state, for the round's details and the failed-round
 * state.
 */
export type SeededState = {
  readonly ruleSet: "player-seed";
  readonly kind: GameKind;
  readonly stage: SeededStage;
  /** The commitment's start deadline, whole Unix seconds, once it passed. */
  readonly deadline?: number;
  /** The verified receipt's result, and when the engine got the start. */
  readonly receipt?: {
    readonly result: StartResult;
    readonly receivedAt: number;
  };
  readonly refusal?: SeededRefusal;
  readonly failure?: SeededFailure;
  /**
   * The last problem the engine answered the start with, as data (W-81's rule):
   * never a claim about fairness.
   */
  readonly problem?: StartProblem;
  /**
   * Both parts of the seed, once the round is over (W-83): "yours" (the typed
   * text, empty when none) and "generated" (`fresh`).
   */
  readonly seed?: { readonly typed: string; readonly fresh: Bytes32 };
  /** `true` once the engine's `s` was revealed and every part of W-87 held. */
  readonly revealChecked: boolean;
};

/** What the Wrapper hears when a round enters the failed-round state (W-88). */
export type RoundFailedEvent = {
  readonly roundId: string;
  readonly failure: SeededFailure;
};
