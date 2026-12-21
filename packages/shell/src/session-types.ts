// What the session gives the Wrapper UI: use cases and read-only state. No
// type here holds a key, a token, the launch code, a signature, a transcript,
// or a signing capability.

import type {
  AutoplayBegin,
  AutoplayOutsideStop,
  AutoplayRequest,
  AutoplayState,
} from "./autoplay-types.ts";
import type {
  ControllerBridgeOptions,
  ControllerMountRefusal,
  RevealMountOptions,
} from "./controller-bridge.ts";
import type { RejectReason } from "./controller-protocol.ts";
import type {
  DelegationBegin,
  DelegationEvent,
  DelegationOffer,
  DelegationState,
  DelegationWindow,
} from "./delegation-types.ts";
import type { ShellErrorCode } from "./errors.ts";
import type { PlaySettings } from "./play-settings.ts";
import type { Bet } from "./round-types.ts";
import type { RoundFailedEvent } from "./seeded-types.ts";
import type { RoundResult, RoundState } from "./session-round.ts";
import type { FreeBetGrant, SnapshotRead } from "./snapshot-read.ts";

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
 * player's own act, made in the frame), a start of a run of autoplay (W-61),
 * which is not the player's act and moves no focus, or the shell's own Snapshot
 * read after a book round's result came from its start's answer (`read`, W-86),
 * which moves no focus either.
 */
export type ChangeSource = "pick" | "autoplay" | "read";

/**
 * The game frame's mount: the frame, its messages, and the incompatible-game
 * notice. The game origin, the allow-list, the Wrapper's own origin, the
 * configuration's `environment`, and the pick use case are the session's own,
 * fixed at open (W-37).
 */
export type GameMountOptions = Omit<
  ControllerBridgeOptions,
  "gameOrigin" | "gameOrigins" | "ownOrigin" | "environment" | "pick" | "depth"
> &
  RevealMountOptions;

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
      /**
       * The player's play settings changed (RFC-010): sent as `settings` to a
       * game that declared `turbo`, through the bridge's rules
       * (`ControllerBridge.settings`); nothing otherwise.
       */
      readonly settings: (settings: PlaySettings) => void;
    }
  | {
      readonly ok: false;
      /** `session-ended`: the session ended, so it mounts no game (W-37). */
      readonly refusal: ControllerMountRefusal | "session-ended";
    };

export type PlaySession = {
  /**
   * Reads the session's Snapshot, validated, and lets the round's checks see
   * it.
   */
  readonly read: () => Promise<SessionRead>;
  /**
   * Sets the player's typed seed for the next bet (W-83): 1 to 64 UTF-8 bytes
   * of text, or `undefined` to clear it. The next bet consumes it, mixed with
   * 32 fresh bytes; a round after it gets fresh bytes alone unless the player
   * sets one again. `false`, with nothing changed, for any other value. Kept in
   * memory only, until the bet stores it with the round's evidence (W-85);
   * never read back.
   */
  readonly setPlayerSeed: (text: string | undefined) => boolean;
  /**
   * Each time a round of this page enters the failed-round state (W-88): its
   * commitment, receipt, reveal, or agreement (W-87) check failed. The Wrapper
   * tells the operator channel (`OperatorChannel.roundFailed`) and shows the
   * round's verify link; the event names the check as data and carries no
   * secret. The page then takes no further bet (`start` is refused
   * `round-failed`). A round is reported once. A store refusing a write
   * (`evidence`) is no failed check and is not reported here; it still stops
   * further bets.
   */
  readonly onRoundFailed: (
    listener: (event: RoundFailedEvent) => void,
  ) => () => void;
  /**
   * "Check again" (W-35): the same as `read`, for a move or cash-out not
   * confirmed (`RoundState.unconfirmed`): it only reads, and sends nothing.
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
  /**
   * The session's round: the held round last in bet order (W-22, RFC-011). With
   * overlap, its `result` shows only once every round before it ended.
   */
  readonly round: () => RoundState | undefined;
  /**
   * The most rounds the page keeps in flight (W-100, RFC-011 section C): 8 once
   * the game of a book session declared `overlap` (fixed after its `hello`) and
   * the evidence store has `setOpenRounds`, 1 otherwise. A result not shown yet
   * holds its place too (`resultShown`).
   */
  readonly depth: () => number;
  /**
   * The page's rounds in flight (RFC-011 section D): how many bets were sent
   * and have not ended for the page, and the ids of those whose round is known,
   * in bet order. With overlap, and before the game's `hello` fixed the depth
   * (a bet sent then is counted, and adopted if overlap comes on); none once
   * the depth is fixed at 1.
   */
  readonly inFlight: () => {
    readonly count: number;
    readonly roundIds: readonly string[];
  };
  /** The places of the depth still free, as `full()` counts them. */
  readonly places: () => number;
  /**
   * With overlap, each held round once it and every round before it ended for
   * the page, in bet order (RFC-011 section F): its read-only state and latest
   * Snapshot. A round that ended with no result (given up, refused) is told
   * too. Never called without overlap.
   */
  readonly onRoundResult: (
    listener: (result: RoundResult) => void,
  ) => () => void;
  /**
   * A bet would be refused `round-exists` now (W-100, RFC-011 sections C and
   * H): the rounds in flight, the ended rounds queued behind an earlier one,
   * and the released results not yet shown hold every place of the depth; or,
   * with `free`, a round is in flight. The shell's own count, for the Bet
   * control. Without overlap, always `false` here (W-22 decides alone).
   */
  readonly full: (free?: boolean) => boolean;
  /**
   * Told once, when the game's accepted `hello` fixed the depth (W-100): a bet
   * sent before it may now have company, so the Bet control's rule is read
   * again. Returns the unsubscribe.
   */
  readonly onDepth: (listener: (depth: number) => void) => () => void;
  /**
   * The UI showed this round's result (or will show none). Until then, and at
   * most for the depth's number of rounds, its evidence record is never evicted
   * (RFC-011 section H), so a shown result has its verify link's evidence.
   */
  readonly resultShown: (roundId: string) => void;
  /**
   * The game origin D of the launched game: the `sessions:redeem` answer's
   * `gameOrigin`, fixed at open (W-37). It is not yet checked: `mountGame`
   * checks it.
   */
  readonly gameOrigin: () => string;
  /**
   * The player's latest round in the game from an earlier session, as the
   * redeem answer named it, or `undefined` when it named none or a member
   * play-client dropped (W-40a): its id, its status as of the launch,
   * `closeReason` (`expired`) and `payout` (on `won` and `lost`, in that
   * round's own currency) when present. Frozen, fixed at the open, never
   * refreshed: a pure read, nothing stored, logged, or sent. A session that
   * ended still gives it.
   */
  readonly previousRound: () =>
    | {
        readonly roundId: string;
        readonly status:
          | "starting"
          | "active"
          | "resolving"
          | "won"
          | "lost"
          | "canceled";
        readonly closeReason?: "expired";
        readonly payout?: {
          readonly value: string;
          readonly decimals: number;
          readonly unit: string;
          readonly formatted: string;
        };
      }
    | undefined;
  /** Mounts the game's controller bridge for D (W-37). */
  readonly mountGame: (options: GameMountOptions) => GameMount;
  /** Answers outside a UI call, with their source: a pick or autoplay (W-61). */
  readonly onChange: (
    listener: (read: SessionRead, source: ChangeSource) => void,
  ) => () => void;
  /** Called once when the session ends (W-7). */
  readonly onEnd: (listener: () => void) => () => void;
  readonly ended: () => boolean;
  /** Ends the session: the key is destroyed and the token forgotten (W-11). */
  readonly end: () => void;
  /** Ends the session and sends its one close (W-103); never rejects. */
  readonly close: (
    leaving?: boolean,
  ) => Promise<"ended" | "unconfirmed" | "failed">;
};
