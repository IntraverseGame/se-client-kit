// What the session holds of the current round (session-play.ts,
// session-reads.ts): the player-seed round (seeded-round.ts), through the use
// cases and read-only state it gives, and the read-only `RoundState` the UI is
// given of it. No type here holds a key, a token, the launch code, a signature
// of the session's key, a transcript, or a signing capability.

import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import type { PickUseCase, PickOutcome } from "./controller-bridge.ts";
import type { RoundSigner } from "./round-signer.ts";
import type { AnswerResult } from "./seeded-result.ts";
import type { SeededFailure, SeededState } from "./seeded-types.ts";
import { isRoundOver } from "./snapshot-reading.ts";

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
   * `checking` until the commitment is checked and the start accepted; `ready`
   * once the round runs (the game may be shown as ready); `failed` once a check
   * refused it (`seededFailure` says which).
   */
  readonly verdict: "checking" | "ready" | "failed";
  /** When `failed`: which check failed and why (W-88). */
  readonly seededFailure?: SeededFailure;
  /** The round is out of sync (W-19, W-44). */
  readonly outOfSync: boolean;
  /** The cash-out control may be offered (W-24). */
  readonly cashOutOffered: boolean;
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
   * 409 held signing (W-19), once the round is out of sync, failed, or over,
   * and once the session has ended. The Wrapper's "Waiting for your move to be
   * confirmed." reads it (W-16). It carries no signature, key, or bytes.
   */
  readonly pending?: "move" | "cash-out";
  /**
   * The round's state under the player-seed rule set (W-82 to W-88): its stage,
   * the commitment's deadline, the receipt's result, a refusal or failure, and,
   * once the round is over, both parts of the player's seed. Public values
   * only.
   */
  readonly seeded: SeededState;
  /**
   * The shell's own `over()` (W-35, W-86): the latest Snapshot shows the round
   * over, or a book start's answer gave its result. The Wrapper decides whether
   * the next bet may start from it, never from a status list.
   */
  readonly over: boolean;
  /**
   * A book round's result from its start's answer (W-86), while no Snapshot of
   * the round shows it over: `won` when the payout is above 0, `lost` at 0 (the
   * answer has no status), and the answer's payout, shown as its `formatted`.
   * Not signed (only the receipt is); W-87's agreement check runs when the
   * Snapshot read lands. It carries no balance: the balance shows as updating
   * until that read (W-34). Absent otherwise.
   */
  readonly result?: {
    readonly status: "won" | "lost";
    readonly payout: AnswerResult["payout"];
  };
  /**
   * The page gave the round up (RFC-011 section B): its commitment did not come
   * within W-84's wait, so nothing was signed for it, and the engine cancels it
   * at its start deadline and returns the stake. Absent otherwise.
   */
  readonly givenUp?: true;
  /**
   * With overlap (RFC-011 section D), a book round whose receipt was accepted
   * while its start's answer gave no result, and that is not the page's newest
   * round (or stopped being it): no read can show it, so it ended for the page
   * at its receipt. The same for a round whose start deadline passed with no
   * receipt while it was not the newest (RFC-011 section F), or, the newest or
   * the one round of a page without overlap, whose read after that deadline
   * failed or showed it not over with no receipt (decision 21): no receipt
   * proves nothing, so no refund is claimed. It is released in bet order with
   * its round id and verify link, and no amount (decision 19's state). Absent
   * otherwise.
   */
  readonly endedAtReceipt?: true;
  /**
   * The caller's label of the press whose start sent the round (`start`'s
   * `batch`): the starts of one press of several rounds share it (W-104). Given
   * back as it was given, with overlap only. Absent otherwise.
   */
  readonly batch?: string;
};

/** A held round's result, as the UI is told it (RFC-011 section F). */
export type RoundResult = {
  /** The round's read-only state, with its `result` when it has one. */
  readonly round: RoundState;
  /** The round's latest validated Snapshot. */
  readonly snapshot: ValidSnapshotV2;
};

/**
 * What the session reads of a round's verdict: `checking` until the start is
 * accepted, `ready`, or `failed` with the check that refused it.
 */
export type FlowVerdict =
  | { readonly state: "checking" }
  | { readonly state: "ready" }
  | {
      readonly state: "failed";
      /** The player-seed check that failed (W-88). */
      readonly seededFailure: SeededFailure;
    };

/** What the session holds of the current round: its use cases and state. */
export type SessionRound = {
  readonly roundId: string;
  readonly bet: { readonly value: string; readonly unit: string };
  readonly grantId: string | undefined;
  /** The transcript state's phase, or `unopened` before it may sign. */
  readonly phase: () => ReturnType<RoundSigner["phase"]> | "unopened";
  /** The shell's latest validated Snapshot of the round. */
  readonly latest: () => ValidSnapshotV2;
  /**
   * Whether the round is over: the latest Snapshot shows it so, or a book
   * start's answer gave its result (W-86).
   */
  readonly over: () => boolean;
  /** A book round's result from its start's answer (W-86), if any. */
  readonly result: () => AnswerResult | undefined;
  /**
   * A config round's board was opened from its start's answer and no read of
   * the round has landed yet (W-86).
   */
  readonly unread: () => boolean;
  /**
   * A later copy of the same status and step tells the game nothing new: the
   * start's answer gave the result, or the board (W-86).
   */
  readonly repeats: () => boolean;
  /** The last failure of a call the round made, for the error state (W-42). */
  readonly lastError: () => Error | undefined;
  /** The move or cash-out whose one W-16 resend was lost too (W-16). */
  readonly unconfirmed: () => "move" | "cash-out" | undefined;
  /** The signer's pending move or cash-out while it may sign. */
  readonly pending: () => "move" | "cash-out" | undefined;
  /**
   * The last Snapshot observed, when it was a stale read of the round (a lower
   * `version` than the round's latest, W-29), which the round did not read in.
   */
  readonly staleRead: () => ValidSnapshotV2 | undefined;
  /** Reads a validated Snapshot; another round's, or `idle`, is ignored. */
  readonly observe: (snapshot: ValidSnapshotV2) => Promise<void>;
  /** Reads the Snapshot from the Play API (`getSnapshot`) and observes it. */
  readonly refresh: () => Promise<void>;
  /** "Check again" (W-35): the same as `refresh`. */
  readonly checkAgain: () => Promise<void>;
  readonly pick: PickUseCase;
  readonly cashOut: () => Promise<PickOutcome>;
  readonly cashOutOffered: () => boolean;
  readonly verdict: () => FlowVerdict;
  /** The round's player-seed state (W-82 to W-88). */
  readonly seeded: () => SeededState;
  /**
   * Whether the round is still in flight for the page (RFC-011 section D): not
   * over, not failed, not refused, and not given up.
   */
  readonly inFlight: () => boolean;
  /** The page gave the round up, for good (RFC-011 section B). */
  readonly givenUp: () => boolean;
  /**
   * An event that may give the round up: a newer round of the page is held, or
   * a round failed a check. Absent where a round is never given up.
   */
  readonly reconsider?: () => void;
  /**
   * The round ended for the page with no result it can show: at its receipt
   * (RFC-011 section D), or at its start deadline with no receipt and no read
   * that shows it over (section F, decision 21).
   */
  readonly endedAtReceipt: () => boolean;
  /**
   * The round's latest validated Snapshot that does not show it over: with
   * overlap, what the UI is shown of a read that shows the round over before
   * its result is released (RFC-011 section F).
   */
  readonly lastOpen: () => ValidSnapshotV2;
};

/**
 * The UI's read-only state of the round: no key, and no bytes it signed;
 * `batch`, the label of the press that sent it, when its start had one.
 */
export const roundStateOf = (
  flow: SessionRound,
  batch?: string,
): RoundState => {
  const verdict = flow.verdict();
  const unconfirmed = flow.unconfirmed();
  const pending = flow.pending();
  const result = flow.result();
  // The answer's result stands only until a Snapshot shows the round over.
  const early = result !== undefined && !isRoundOver(flow.latest());
  return Object.freeze({
    roundId: flow.roundId,
    bet: Object.freeze({ value: flow.bet.value, unit: flow.bet.unit }),
    ...(flow.grantId === undefined ? {} : { grantId: flow.grantId }),
    ...(batch === undefined ? {} : { batch }),
    verdict: verdict.state,
    ...(verdict.state === "failed"
      ? { seededFailure: verdict.seededFailure }
      : {}),
    outOfSync: flow.phase() === "out-of-sync",
    cashOutOffered: flow.cashOutOffered(),
    ...(unconfirmed === undefined ? {} : { unconfirmed }),
    ...(pending === undefined ? {} : { pending }),
    seeded: flow.seeded(),
    over: flow.over(),
    ...(flow.givenUp() ? { givenUp: true as const } : {}),
    ...(flow.endedAtReceipt() ? { endedAtReceipt: true as const } : {}),
    ...(early
      ? {
          result: Object.freeze({
            status: result.status,
            payout: result.payout,
          }),
        }
      : {}),
  });
};
