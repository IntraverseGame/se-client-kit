// What the session holds of the current round (session-play.ts,
// session-reads.ts): a config round's flow (round-flow.ts) or a book round
// (book-round.ts), through the use cases and read-only state they share, and
// the read-only `RoundState` the UI is given of it.

import type { FailReason } from "./chain-decision.ts";
import type { DelegationFailure } from "./delegation-types.ts";
import type { RoundFlow } from "./round-flow.ts";
import type { VerificationFailure } from "./round-verification.ts";
import type { RoundState } from "./session-types.ts";
import type { TipCheckFailure } from "./tip-check.ts";

/**
 * What the session reads of a round's verdict: `checking` until W-26 decided,
 * `ready`, or `failed` with what the player is shown. A config round's
 * `RoundVerdict` is one; a book round, which W-26 does not apply to, is `ready`
 * unless it changed (W-52), and then `failed`.
 */
export type FlowVerdict =
  | { readonly state: "checking" }
  | { readonly state: "ready" }
  | {
      readonly state: "failed";
      readonly shown: FailReason;
      /** Which check refused the round, or `changed` for a book round (W-52). */
      readonly failure: VerificationFailure | "changed";
      /** The tip check's failure, when `failure` is `tip-check` (W-26b). */
      readonly tipFailure?: TipCheckFailure | "bind";
      /** The delegation check's, when `failure` is `delegation` (W-72). */
      readonly delegationFailure?: DelegationFailure;
    };

/**
 * What the session holds of the current round, a config round's flow or a book
 * round's (book-round.ts): its use cases and read-only state, without a config
 * round's evidence and resend.
 */
export type SessionRound = Pick<
  RoundFlow,
  | "roundId"
  | "bet"
  | "grantId"
  | "phase"
  | "latest"
  | "over"
  | "cancel"
  | "lastError"
  | "unconfirmed"
  | "pending"
  | "staleRead"
  | "observe"
  | "refresh"
  | "checkAgain"
  | "pick"
  | "cashOut"
  | "cashOutOffered"
> & {
  readonly verdict: () => FlowVerdict;
};

/** The UI's read-only state of the round: no key, signature, or bytes. */
export const roundStateOf = (flow: SessionRound): RoundState => {
  const verdict = flow.verdict();
  const unconfirmed = flow.unconfirmed();
  const pending = flow.pending();
  return Object.freeze({
    roundId: flow.roundId,
    bet: Object.freeze({ value: flow.bet.value, unit: flow.bet.unit }),
    ...(flow.grantId === undefined ? {} : { grantId: flow.grantId }),
    verdict: verdict.state,
    ...(verdict.state === "failed"
      ? {
          shown: verdict.shown,
          failure: verdict.failure,
          ...(verdict.tipFailure === undefined
            ? {}
            : { tipFailure: verdict.tipFailure }),
          ...(verdict.delegationFailure === undefined
            ? {}
            : { delegationFailure: verdict.delegationFailure }),
        }
      : {}),
    outOfSync: flow.phase() === "out-of-sync",
    cashOutOffered: flow.cashOutOffered(),
    cancel: flow.cancel(),
    ...(unconfirmed === undefined ? {} : { unconfirmed }),
    ...(pending === undefined ? {} : { pending }),
  });
};
