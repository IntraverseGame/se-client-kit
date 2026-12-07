// What the session holds of the current round (session-play.ts,
// session-reads.ts): a config round's flow (round-flow.ts) or a book round
// (book-round.ts), through the use cases and read-only state they share, and
// the read-only `RoundState` the UI is given of it. No type here holds a key, a
// token, the launch code, a signature of the session's key, a transcript, or a
// signing capability.

import type { BookStartEvidence } from "./book-start.ts";
import type { CancelState } from "./cancel-state.ts";
import type { FailReason } from "./chain-decision.ts";
import type { DelegationFailure } from "./delegation-types.ts";
import type { RoundFlow } from "./round-flow.ts";
import type { TipFailure, VerificationFailure } from "./round-verification.ts";
import type { SeededFailure, SeededState } from "./seeded-types.ts";
import type { AnySnapshot } from "./session-snapshot.ts";
import type { SignedStartState, StartFailure } from "./start-checks.ts";
import type { TipCheckFailure } from "./tip-check.ts";

/**
 * Which check refused a round (a machine code; the Wrapper gives each a player
 * label, W-48, RFC-005): one of W-26's five check reasons (`missing`,
 * `pinned-mismatch`, `cross-field`, `recover-mismatch`, `ready-mismatch`),
 * `reissued` (a re-issue, W-26), `tip-check` (W-26a, W-26b; `tipFailure` says
 * why), `delegation` (W-72; `delegationFailure` says why), `changed` (a book
 * round whose record changed, W-52), or `signed-start` (a book round whose
 * signed start was not signed, W-75 to W-79; `startFailure` says why).
 */
export type RoundFailure =
  | VerificationFailure
  | "changed"
  | "signed-start"
  | "player-seed";

/** Why the tip check failed (W-26a, W-26b), or `bind` for the bind rule alone. */
export type RoundTipFailure = TipFailure;

/** What the UI may know of the current round (read-only). */
export type RoundState = {
  readonly roundId: string;
  /**
   * The bet the shell sent in the round's start, as its `AmountRequest` (base
   * units as a decimal string, and the unit): what the round staked, so the
   * Wrapper words a result from its payout against it (W-31). Not a secret.
   */
  readonly bet: { readonly value: string; readonly unit: string };
  /**
   * The `grantId` the round's start carried, which makes it a free bet: its
   * `bet` is then the grant's stake, and its `payout` the credit alone, the
   * winnings, which the Wrapper words a result from (W-31). Absent on a round
   * paid from the balance. Not a secret.
   */
  readonly grantId?: string;
  /**
   * `checking` until W-26 has decided; `ready` once every check passed (the
   * game may be shown as ready); `failed` with what the player is shown. A book
   * round, which W-26 does not apply to, is `ready` from its start unless it
   * changed (W-52: `failed`, "this round failed verification").
   */
  readonly verdict: "checking" | "ready" | "failed";
  /**
   * When `failed`: "this round failed verification" or "could not verify the
   * chain".
   */
  readonly shown?: FailReason;
  /**
   * When `failed`: which check refused the round (`RoundFailure`). A machine
   * code, never shown as it is: the Wrapper shows its player label.
   */
  readonly failure?: RoundFailure;
  /** When `failure` is `tip-check`: why the tip check failed (W-26b). */
  readonly tipFailure?: RoundTipFailure;
  /** When `failure` is `delegation`: why the delegation check failed (W-72). */
  readonly delegationFailure?: DelegationFailure;
  /** When `failure` is `signed-start`: why no start was signed (W-79). */
  readonly startFailure?: StartFailure;
  /** When `failure` is `player-seed`: which check failed and why (W-88). */
  readonly seededFailure?: SeededFailure;
  /** The round is out of sync (W-19, W-44). */
  readonly outOfSync: boolean;
  /** The cash-out control may be offered (W-24). */
  readonly cashOutOffered: boolean;
  /**
   * The required cancel's progress (W-25, W-33, W-35): `none` until it is
   * reached. While it is `in-flight`, `settling`, or `check-later` the round is
   * not over, whatever a Snapshot from elsewhere shows, and the Wrapper keeps
   * reading it (`settling`: the poll; `check-later`: "check again" and the
   * background read); `ended` is over, with no result claim ("round ended");
   * `not-taken` leaves the round open until its expiry rule closes it.
   */
  readonly cancel: CancelState;
  /**
   * Set while the pending move or cash-out had its one W-16 resend and that
   * resend was lost too, with the round still `active` and the action neither
   * applied nor refused: "your move (or cash-out) hasn't been confirmed".
   * Nothing more is sent or signed for it; only a read settles it (the
   * session's `checkAgain` is one), or the round ends by its expiry rule.
   * Absent otherwise.
   */
  readonly unconfirmed?: "move" | "cash-out";
  /**
   * The round signer's pending move or cash-out (never a cancel) while the
   * signer's phase is `open` or `adopted`: set from the signature, recorded
   * before its send (W-16), until a Snapshot shows the action applied; kept
   * beside `unconfirmed` after the lost resend. Absent otherwise: once a 400 or
   * 409 held signing (W-19), once the round is out of sync, re-issued, failed,
   * or over, and once the session has ended. The Wrapper's "Waiting for your
   * move to be confirmed." reads it (W-16). It carries no signature, key, or
   * bytes.
   */
  readonly pending?: "move" | "cash-out";
  /**
   * A signed-start book round's start (W-76 to W-81): the verified issuance,
   * the client seed, the slot, the `startHash`, the verified receipt, and the
   * backend's refusal, each once the shell has it, for the round's details.
   * Absent for any other round. Public values: no key, and no signature of the
   * session's key.
   */
  readonly signedStart?: SignedStartState;
  /**
   * A round of the player-seed rule set (W-82 to W-88): its stage, the
   * commitment's deadline, the receipt's result, a refusal or failure, and,
   * once the round is over, both parts of the player's seed. Absent for a
   * `block` round. Public values only.
   */
  readonly seeded?: SeededState;
};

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
      /**
       * Which check refused the round, `changed` for a book round (W-52), or
       * `signed-start` for a book round's signed start (W-75 to W-79).
       */
      readonly failure:
        | VerificationFailure
        | "changed"
        | "signed-start"
        | "player-seed";
      /** The tip check's failure, when `failure` is `tip-check` (W-26b). */
      readonly tipFailure?: TipCheckFailure | "bind";
      /** The delegation check's, when `failure` is `delegation` (W-72). */
      readonly delegationFailure?: DelegationFailure;
      /** The signed start's, when `failure` is `signed-start`. */
      readonly startFailure?: StartFailure;
      /** The player-seed check's, when `failure` is `player-seed`. */
      readonly seededFailure?: SeededFailure;
    };

/**
 * What the session holds of the current round, a config round's flow or a book
 * round's (book-round.ts): its use cases and read-only state, without a config
 * round's evidence and resend.
 */
export type SessionRound = {
  readonly roundId: RoundFlow["roundId"];
  readonly bet: RoundFlow["bet"];
  readonly grantId: RoundFlow["grantId"];
  readonly phase: RoundFlow["phase"];
  /** The shell's latest validated Snapshot of the round, of either rule set. */
  readonly latest: () => AnySnapshot;
  readonly over: RoundFlow["over"];
  readonly cancel: RoundFlow["cancel"];
  readonly lastError: RoundFlow["lastError"];
  readonly unconfirmed: RoundFlow["unconfirmed"];
  readonly pending: RoundFlow["pending"];
  readonly staleRead: () => AnySnapshot | undefined;
  /**
   * Reads a validated Snapshot of the round, of either rule set: a round reads
   * only its own rule set's.
   */
  readonly observe: (snapshot: AnySnapshot) => Promise<void>;
  readonly refresh: RoundFlow["refresh"];
  readonly checkAgain: RoundFlow["checkAgain"];
  readonly pick: RoundFlow["pick"];
  readonly cashOut: RoundFlow["cashOut"];
  readonly cashOutOffered: RoundFlow["cashOutOffered"];
  readonly verdict: () => FlowVerdict;
  /** A book round's signed-start evidence (W-76 to W-80); none otherwise. */
  readonly signedStart?: () => BookStartEvidence | undefined;
  /** A player-seed round's state (W-82 to W-88); none for a `block` round. */
  readonly seeded?: () => SeededState;
};

/** A `block` round's flow or book round (round-flow.ts, book-round.ts). */
export type BlockRound = Pick<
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
  readonly signedStart?: () => BookStartEvidence | undefined;
};

/** What the UI is shown of a signed start: public values only, no key. */
const signedStartOf = (
  evidence: BookStartEvidence | undefined,
): SignedStartState | undefined => {
  if (evidence?.issuance === undefined && evidence?.refusal === undefined) {
    return undefined;
  }
  const { issuance, clientSeed, start, signed, receipt, refusal } = evidence;
  return Object.freeze({
    ...(issuance === undefined ? {} : { issuance }),
    ...(clientSeed === undefined ? {} : { clientSeed }),
    ...(start === undefined
      ? {}
      : {
          slot: Object.freeze({
            slot: start.slot.toString(),
            blockhash: start.blockhash,
            slotSource: start.slotSource,
            degraded: evidence.degraded === true,
          }),
        }),
    ...(signed === undefined ? {} : { startHash: signed.startHash }),
    ...(receipt === undefined ? {} : { receipt }),
    ...(refusal === undefined ? {} : { refusal }),
  });
};

/** The UI's read-only state of the round: no key, and no bytes it signed. */
export const roundStateOf = (flow: SessionRound): RoundState => {
  const verdict = flow.verdict();
  const signedStart = signedStartOf(flow.signedStart?.());
  const seeded = flow.seeded?.();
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
          ...(verdict.startFailure === undefined
            ? {}
            : { startFailure: verdict.startFailure }),
          ...(verdict.seededFailure === undefined
            ? {}
            : { seededFailure: verdict.seededFailure }),
        }
      : {}),
    outOfSync: flow.phase() === "out-of-sync",
    cashOutOffered: flow.cashOutOffered(),
    cancel: flow.cancel(),
    ...(unconfirmed === undefined ? {} : { unconfirmed }),
    ...(pending === undefined ? {} : { pending }),
    ...(signedStart === undefined ? {} : { signedStart }),
    ...(seeded === undefined ? {} : { seeded }),
  });
};
