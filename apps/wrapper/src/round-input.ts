// What the UI reads from a Snapshot and from a typed error, and the result of
// one Snapshot read. These are the UI's input port: the values are handed over
// already validated against `se.snapshot/1` (W-28), never parsed here. Each type
// is the read-only subset of the contract's type that the UI renders, so a
// validated Snapshot is assignable to it as it is (the component tests hold
// the golden vectors to that). The UI never reads a field it does not list
// here, so an absent field is never read as hidden state (W-29).

import {
  isRoundOver,
  type SeededFailure,
  type SeededState,
} from "@intraverse/se-client-shell";

export type { SeededFailure, SeededState };

/** `Amount`: the fields used for a decision (`value`) and for display. */
export type ShownAmount = {
  /** Base units, base 10; compared only as `bigint` (W-34). */
  readonly value: string;
  readonly decimals: number;
  readonly unit: string;
  /** What the player sees (W-34, W-48). */
  readonly formatted: string;
};

export type RoundStatus =
  | "idle"
  | "starting"
  | "active"
  | "resolving"
  | "won"
  | "lost"
  | "canceled";

/** The fields that say whether a round is over, and whether it is polled. */
export type RoundProgress = {
  readonly status: RoundStatus;
  readonly closeReason?: "expired";
};

/**
 * Whether the round is over (W-39, W-40): the shell's `isRoundOver`, the one
 * place the kit decides it. The Wrapper keeps no status list of its own.
 */
export const roundIsOver = (snapshot: RoundProgress): boolean =>
  isRoundOver(snapshot);

/** Whether the bar holds `shown`, a held round's result, over (W-101). */
export const resultHeld = (
  view: {
    readonly blocking?: unknown;
    readonly revealing?: readonly string[];
  },
  shown: (RoundProgress & { readonly roundId?: string }) | undefined,
): boolean =>
  view.blocking === undefined &&
  shown?.roundId !== undefined &&
  view.revealing?.includes(shown.roundId) === true &&
  roundIsOver(shown);

/**
 * How the Wrapper reads the Snapshot again (W-35): `fast`, with bounded backoff
 * and the slow rate; or `background`, one read every 30 s, while a move or
 * cash-out is not confirmed (W-16).
 */
export type PollMode = "fast" | "background";

/**
 * How the Wrapper polls while it shows `snapshot` (W-35): in the background
 * while an `active` round's move or cash-out is not confirmed (`unconfirmed`,
 * W-16); otherwise fast while the round is not over and waits on the server,
 * not on the player (`starting` and `resolving` today).
 */
export const pollModeOf = (
  snapshot: RoundProgress,
  unconfirmed = false,
): PollMode | undefined => {
  if (unconfirmed && snapshot.status === "active") return "background";
  return snapshot.status !== "idle" &&
    snapshot.status !== "active" &&
    !roundIsOver(snapshot)
    ? "fast"
    : undefined;
};

/** Whether the Wrapper polls fast while it shows `snapshot` (W-35). */
export const isPolled = (
  snapshot: RoundProgress,
  unconfirmed = false,
): boolean => pollModeOf(snapshot, unconfirmed) === "fast";

export type SnapshotInput = {
  /**
   * The document's schema: only a `se.snapshot/2` one may turn autoplay on
   * (W-61). Read by the shell's `autoplayPolicyOf` only.
   */
  readonly schema?: string;
  /** Per session, increasing; a lower one is a stale response (W-29). */
  readonly version: number;
  /** `playback` is a book round (W-50 to W-56); `steps` any other. */
  readonly presentation: "steps" | "playback";
  readonly status: RoundStatus;
  /** Shown beside the status, never a status of its own (W-33). */
  readonly closeReason?: "expired";
  /** UUIDv7 text; absent only when `idle`. */
  readonly roundId?: string;
  readonly context: {
    /** The session's language (W-48). */
    readonly language: string;
    readonly mode?: "real" | "demo";
    readonly links?: {
      readonly lobby?: string;
      readonly deposit?: string;
    };
    /**
     * The operator's autoplay policy (W-61): the only source of autoplay, read
     * by the shell's `autoplayPolicyOf` (absent, or counts not strictly
     * ascending: autoplay off).
     */
    readonly autoplay?: {
      readonly counts: readonly number[];
      readonly minIntervalMs: number;
      readonly requireLossLimit: boolean;
    };
  };
  readonly bet: {
    readonly balance: ShownAmount;
    readonly minBet: ShownAmount;
    readonly maxBet: ShownAmount;
    readonly suggestedBets: readonly ShownAmount[];
    readonly defaultBet: ShownAmount;
  };
  /** For display only, never for money (W-34). */
  readonly currentMultiplier?: number;
  /**
   * Of the game's config, only what the Wrapper shows: its kind, a book round's
   * `rtp.decimal` (W-56), and a config round's option counts (W-61).
   * `rtp.fraction`, the draw, and the `packageHash` are never read here.
   */
  readonly config: {
    readonly kind: "steps" | "book";
    readonly rtp?: { readonly decimal: string };
    /** A config round's steps: their option counts, for W-61's strategy. */
    readonly steps?: readonly { readonly optionCount: number }[];
  };
  /** What a won or lost round credits, by the server; `0` for none (W-31). */
  readonly payout?: ShownAmount;
  /**
   * What cashing out now credits the player, computed by the server: on an
   * `active` steps round after its first step only (the schema forbids it on
   * every other status, at step 0, and on `playback`), and optional. A quote,
   * not money held: a losing pick takes it away. Shown on the cash-out control
   * as `formatted`; never derived from `currentMultiplier` (W-31, W-34).
   */
  readonly cashOutValue?: ShownAmount;
  /** The open round's banked amount, for a granted game's `money` (W-107). */
  readonly bankedAmount?: ShownAmount;
};

/** A typed Play API error, validated (`PlayProblem`). */
export type ProblemInput = {
  /** One of the schema's closed `ErrorCode` list; the UI branches on it (W-42). */
  readonly code: string;
  readonly retryable: boolean;
  /** Shown in every error state, so support can find the call (W-41). */
  readonly requestId?: string;
  /** `ROUND_ACTIVE` only: the open round, validated with the problem. */
  readonly snapshot?: SnapshotInput;
};

/**
 * What the shell's checks say of the Snapshot's round (W-19, W-24, W-84), when
 * the shell holds it. A round it does not hold (one resumed from
 * `ROUND_ACTIVE`, W-42) has none: it is shown, and the player cannot move in
 * it.
 */
export type RoundCheck = {
  /**
   * `checking` until W-84 decided: the game is not shown as ready. `failed`
   * says what the player is shown.
   */
  readonly verdict: "checking" | "ready" | "verification-failed";
  /**
   * A player-seed round's state (W-82 to W-88): its stage, the refusal or
   * failure, and both seed parts once it is over. Public values only.
   */
  readonly seeded?: SeededState;
  /** When the verdict failed: which check failed (W-88). */
  readonly seededFailure?: SeededFailure;
  /** W-19's out-of-sync state (W-44). */
  readonly outOfSync: boolean;
  /** The cash-out control is offered (W-24). */
  readonly cashOutOffered: boolean;
  /**
   * What the round staked: the bet the shell sent in its start (the shell's
   * `RoundState.bet`); base units compared only as a `bigint` (W-34). On a
   * round paid from the balance a result is worded from its payout against it
   * (W-31); without it, from its status.
   */
  readonly bet?: { readonly value: string; readonly unit: string };
  /**
   * The `grantId` the round's start carried (the shell's `RoundState.grantId`):
   * the round is a free bet, and a result is worded from its payout, the
   * credit, alone (W-31). Absent on a round paid from the balance.
   */
  readonly grantId?: string;
  /**
   * The round's move or cash-out whose one resend was lost too, neither applied
   * nor refused (W-16): "your move (or cash-out) hasn't been confirmed", read
   * in the background and on "check again" until a read settles it. Absent
   * otherwise.
   */
  readonly unconfirmed?: "move" | "cash-out";
  /**
   * The round's move or cash-out signed and not yet seen applied, while the
   * round may sign (the shell's `RoundState.pending`): the bar's waiting detail
   * reads it beside an error (W-16, W-57). It is never a signature, a key, or
   * bytes. Absent otherwise.
   */
  readonly pending?: "move" | "cash-out";
  /**
   * The round's result came from its start's answer (W-86), not from a
   * Snapshot: the shell's own `over()` holds and no read of the round shows it
   * over yet. The shown status and payout are the shell's result; the balance
   * shows as updating (W-34), and the round id and verify link wait for the
   * read (W-39). Absent otherwise.
   */
  readonly early?: true;
  /**
   * The round ended for the page with no result it can show (the shell's
   * `RoundState.endedAtReceipt`): at its receipt (RFC-011 section D), or at its
   * start deadline with no receipt and no read that shows it over (section F,
   * decision 21). Absent otherwise.
   */
  readonly endedAtReceipt?: true;
};

/** The outcome of one Snapshot read, as the session hands it to the UI. */
export type SnapshotRead =
  /** A Snapshot that passed validation (W-28), with the shell's checks. */
  | {
      readonly kind: "snapshot";
      readonly snapshot: SnapshotInput;
      readonly check?: RoundCheck;
    }
  /** A typed error that passed validation (W-42). */
  | { readonly kind: "problem"; readonly problem: ProblemInput }
  /**
   * A response that failed validation, or that is not usable at all: it is not
   * rendered and not forwarded (W-28); the generic error state shows.
   */
  | { readonly kind: "rejected" }
  /** No response: offline, DNS, TLS, reset, or the timeout (W-43). */
  | { readonly kind: "network" }
  /** The session ended (W-7): the key and the token are gone. */
  | { readonly kind: "session-ended" }
  /**
   * A Snapshot changed the session's presentation (W-53): it was not read in,
   * and the session reads, signs, starts, and forwards nothing more until the
   * page is reloaded.
   */
  | { readonly kind: "session-changed" }
  /**
   * The shell did not act on the player's request: nothing was sent. `reason`
   * is the shell's; the refusals of a bet the player is told of have words of
   * their own (`evidence-full`, `old-rule-refused`, `round-failed`).
   */
  | { readonly kind: "refused"; readonly reason?: string };

// A player-seed round past its start deadline with no receipt (W-86, RFC-011
// decision 21, decided 2026-12-14): no receipt proves nothing about the
// round's outcome. W-86's refund line is claimed only on a signed late receipt
// (`late`, or `not open` after the deadline) or on a read that shows a config
// round `canceled` (a book round never shows `canceled`, and a read that shows
// the session `idle` proves nothing for it). A round the shell ended for the
// page with no result that no read shows over shows decision 19's state
// instead ("Round over").

/** Whether W-86's refund line may be shown for the round. */
export const refundClaimed = (
  status: SnapshotInput["status"],
  seeded: SeededState | undefined,
): boolean =>
  seeded?.stage === "refused" &&
  seeded.refusal === "late" &&
  (seeded.receipt !== undefined || status === "canceled");

/**
 * Whether the shown round ended for the page with no result and no read shows
 * it over: decision 19's state, with its round id and verify link, no amount,
 * and the balance as updating.
 */
export const endedUnread = (
  snapshot: SnapshotInput | undefined,
  check: RoundCheck | undefined,
): snapshot is SnapshotInput =>
  check?.endedAtReceipt === true &&
  snapshot !== undefined &&
  !roundIsOver(snapshot);
