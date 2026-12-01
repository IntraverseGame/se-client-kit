// What the session gives the Wrapper UI: use cases and read-only state. No
// type here holds a key, a token, the launch code, a signature, a transcript,
// or a signing capability.

import type {
  AutoplayBegin,
  AutoplayOutsideStop,
  AutoplayRequest,
  AutoplayState,
} from "./autoplay-types.ts";
import type { CancelState } from "./cancel-state.ts";
import type { FailReason } from "./chain-decision.ts";
import type {
  ControllerBridgeOptions,
  ControllerMountRefusal,
} from "./controller-bridge.ts";
import type { RejectReason } from "./controller-protocol.ts";
import type {
  DelegationBegin,
  DelegationEvent,
  DelegationFailure,
  DelegationOffer,
  DelegationState,
  DelegationWindow,
} from "./delegation-types.ts";
import type { ShellErrorCode } from "./errors.ts";
import type { Bet } from "./round-start.ts";
import type { TipFailure, VerificationFailure } from "./round-verification.ts";
import type { FreeBetGrant, SnapshotRead } from "./snapshot-read.ts";

/**
 * Which check refused a round (a machine code; the Wrapper gives each a player
 * label, W-48, RFC-005): one of W-26's five check reasons (`missing`,
 * `pinned-mismatch`, `cross-field`, `recover-mismatch`, `ready-mismatch`),
 * `reissued` (a re-issue, W-26), `tip-check` (W-26a, W-26b; `tipFailure` says
 * why), `delegation` (W-72; `delegationFailure` says why), or `changed` (a book
 * round whose record changed, W-52).
 */
export type RoundFailure = VerificationFailure | "changed";

/** Why the tip check failed (W-26a, W-26b), or `bind` for the bind rule alone. */
export type RoundTipFailure = TipFailure;

/** Why no session opened, or the session that did. */
export type SessionOpening =
  /** The fragment held no launch code (W-1a): nothing was sent. */
  | { readonly kind: "no-launch-code" }
  /** The redeem was refused or got no answer; it is never repeated (W-2). */
  | { readonly kind: "redeem-failed" }
  /** Another tab holds the session's signer lock (W-14). */
  | { readonly kind: "other-tab" }
  /** The browser has no usable Web Locks API: nothing is signed (W-14). */
  | { readonly kind: "unsupported" }
  /**
   * The action key, drawn at the open (W-9), could not be drawn: the lock is
   * released, the token forgotten, and nothing is read or signed.
   */
  | { readonly kind: "key-generation" }
  | { readonly kind: "open"; readonly session: PlaySession };

/** A use case's answer, as the UI renders it. */
export type SessionRead =
  | SnapshotRead
  /** The session ended (W-7): the key and the token are gone. */
  | { readonly kind: "session-ended" }
  /**
   * A Snapshot changed the session's presentation, model, `config.kind`, or
   * `config.model` (W-53): it was not read in, and from now until the page is
   * reloaded the session reads, signs, starts, and forwards nothing. Final, as
   * the states of W-44; the Wrapper shows "this round failed verification".
   */
  | { readonly kind: "session-changed" }
  /** The shell did not act: nothing was signed or sent. */
  | {
      readonly kind: "refused";
      readonly reason: RejectReason | ShellErrorCode;
    };

/**
 * Where an answer outside a call of the UI came from: the game's pick (the
 * player's own act, made in the frame), or a start of a run of autoplay (W-61),
 * which is not the player's act and moves no focus.
 */
export type ChangeSource = "pick" | "autoplay";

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
};

/**
 * The game frame's mount: the frame, its messages, and the incompatible-game
 * notice. The game origin, the allow-list, the Wrapper's own origin, the
 * configuration's `environment`, and the pick use case are the session's own,
 * fixed at open (W-37).
 */
export type GameMountOptions = Omit<
  ControllerBridgeOptions,
  "gameOrigin" | "gameOrigins" | "ownOrigin" | "environment" | "pick"
>;

export type GameMount =
  | {
      readonly ok: true;
      readonly gameOrigin: string;
      /** The path of the game's page on D, to frame D plus it (W-37). */
      readonly gamePath: string;
      /**
       * The band the Wrapper's bar covers from the frame's bottom changed
       * (RFC-005): sent as `layout` to a game that declared `inset`, through
       * the bridge's rules (`ControllerBridge.layout`); nothing otherwise.
       */
      readonly layout: (insetBottom: number) => void;
    }
  | {
      readonly ok: false;
      /** `session-ended`: the session ended, so it mounts no game (W-37). */
      readonly refusal: ControllerMountRefusal | "session-ended";
    };

export type PlaySession = {
  /**
   * Reads the session's Snapshot, validated, and lets the round's checks see
   * it. While the round's cancel is `settling` it is one of the cancel's
   * counted reads, and from `check-later` its "check again" read (W-35); while
   * the cancel is `in-flight`, `settling`, or `check-later` the answer is the
   * round's own latest Snapshot, never one from elsewhere (W-25).
   */
  readonly read: () => Promise<SessionRead>;
  /**
   * "Check again" (W-35): from `check-later`, one read under the cancel's
   * settling rules, which may settle it; otherwise the same as `read` (as for a
   * move or cash-out not confirmed, `RoundState.unconfirmed`: it only reads,
   * and sends nothing).
   */
  readonly checkAgain: () => Promise<SessionRead>;
  /**
   * Starts a round with a bet copied from the Snapshot's `Amount` (W-22),
   * carrying the registered delegation, if any (W-70). With a `grantId` (a
   * free-bet grant's, which the caller got from the Play API) the round is a
   * free bet: `bet` is the grant's stake and the body carries `grantId`.
   * Refused `delegation-refused`, with nothing sent, while the delegation's
   * state is `refused` or a "Sign again" attempt begun from it is open (W-71).
   */
  readonly start: (bet: Bet, grantId?: string) => Promise<SessionRead>;
  /**
   * The player's usable free-bet grants (W-74), every page of the Play API's
   * `listGrants` in its order (soonest `expiresAt`, then `grantId`), followed
   * by `nextPageToken` up to 10 pages of 100 grants, validated strictly. A
   * grant's `stake` is the `bet` of a start with its `grantId`. A read whose
   * first page fails or is not valid, and a session that ended or changed (at
   * any point of the read), answer `[]`; a later page that fails while the
   * session stands ends the read and keeps the pages already read. A failure
   * that is not the Play API's rejects (the Wrapper treats a rejection as no
   * grants); it never shows an error. A token that repeats the one just sent,
   * or a page that adds no new grant, ends the read. It is not a start or a
   * cash-out (never `busy`), signs nothing, and touches no round. The list is
   * advice, not a reservation: a start may still be refused
   * `FAILED_PRECONDITION`.
   */
  readonly grants: () => Promise<readonly FreeBetGrant[]>;
  /** Cashes out the current round, on the player's request only (W-24). */
  readonly cashOut: () => Promise<SessionRead>;
  /**
   * Begins an autoplay run of book rounds (RFC-005, W-61): `count` W-22 starts
   * of the bet, each copied from the latest Snapshot's own `Amount`, the next
   * only `minIntervalMs` after the previous result, stopping on the first stop
   * rule that holds. Refused, with nothing sent, when the session's rounds are
   * not book rounds, a round is open, a run goes, or the bet is not offered or
   * not covered. While a run goes `start` is refused `busy`; the run's answers
   * reach the UI through `onChange`.
   */
  readonly autoplay: (request: AutoplayRequest) => AutoplayBegin;
  /** A stop only the page sees: the player's, or the page hidden (Q3). */
  readonly stopAutoplay: (reason: AutoplayOutsideStop) => void;
  readonly autoplayState: () => AutoplayState;
  /** Each change of the run's state. */
  readonly onAutoplay: (listener: (state: AutoplayState) => void) => () => void;
  /** The wallet delegation's state (W-69), read-only. */
  readonly delegation: () => DelegationState;
  /**
   * Whether the shell offers "Link a wallet" (W-64's first two conditions) and,
   * when it does, the notice the wallet would sign (W-63, W-65).
   */
  readonly delegationOffer: () => DelegationOffer;
  /**
   * Takes the handle `window.open` returned under the confirm's click (or
   * `null`, a blocked window) and begins the attempt (W-66): the 10 s wait for
   * `ready`, the polling of `closed`, and the one `request`. A refused begin
   * closes the handle it was given and posts nothing to it.
   */
  readonly beginDelegation: (
    handle: DelegationWindow | null,
  ) => DelegationBegin;
  /** A `message` event the Wrapper routed from the signing window's handle. */
  readonly receiveDelegation: (event: DelegationEvent) => void;
  /**
   * "Continue without" (W-71): forgets the delegation, registered or refused;
   * the state is `offered` again.
   */
  readonly dropDelegation: () => void;
  /** Each change of the delegation's state. */
  readonly onDelegation: (
    listener: (state: DelegationState) => void,
  ) => () => void;
  readonly round: () => RoundState | undefined;
  /**
   * The game origin D of the launched game: the `sessions:redeem` answer's
   * `gameOrigin`, fixed at open (W-37). It is not yet checked: `mountGame`
   * checks it.
   */
  readonly gameOrigin: () => string;
  /**
   * Mounts the game's controller bridge for D, with the session's pick use
   * case, allow-list, and own origin (W-37).
   */
  readonly mountGame: (options: GameMountOptions) => GameMount;
  /**
   * Answers that arrive outside a call of the UI, with where each came from: a
   * game's pick, or a start of a run of autoplay (W-61).
   */
  readonly onChange: (
    listener: (read: SessionRead, source: ChangeSource) => void,
  ) => () => void;
  /** Called once when the session ends (W-7). */
  readonly onEnd: (listener: () => void) => () => void;
  readonly ended: () => boolean;
  /** Ends the session: the key is destroyed and the token forgotten (W-11). */
  readonly end: () => void;
};
