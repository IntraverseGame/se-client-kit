// What the UI is given besides its state: the player intents that are wired,
// the environment's verify base, the lobby and deposit rules, and the wallet
// delegation as the menu and the alert line show it (W-64, W-69, W-71).

import type {
  DelegationFailureReason,
  DelegationRefusalCode,
} from "@intraverse/se-client-shell";

import type { ColumnOptions, StartIntent } from "./column-options.ts";
import type { LinkRules } from "./operator-links.ts";
import type { SettingsView, SoundView } from "./play-settings.ts";
import type {
  ProblemInput,
  RoundCheck,
  ShownAmount,
  SnapshotInput,
} from "./round-input.ts";

/**
 * What the player can ask for. A control is shown only when its intent is
 * wired: the start, cash-out, and "check again" intents come from the session.
 */
export type Intents = {
  /** Starts a round; with a `grantId`, a free bet at the grant's stake (W-74). */
  readonly start?: StartIntent;
  /** Cashes out the round, on the player's request only (W-24). */
  readonly cashOut?: () => void;
  /**
   * "Check again" (W-33, W-35): one read of a round whose move or cash-out is
   * not confirmed (W-16), which may settle it. It only reads: nothing is sent
   * or signed.
   */
  readonly checkAgain?: () => void;
  readonly retry?: () => void;
  /** Copies a round id (the platform clipboard). */
  readonly copyText?: (text: string) => Promise<void>;
  /**
   * Begins a run of autoplay of `count` rounds at `bet` (W-61, the shell's),
   * with the player's limits in base units. It answers `begun`;
   * `loss-limit-required` (no loss limit where the rule requires one) or
   * `loss-limit-below-bet` (the shell refused a loss limit below the bet), with
   * nothing sent; or `refused`, any other refusal, shown as the generic error.
   */
  readonly autoplay?: (
    count: number,
    bet: ShownAmount,
    limits: AutoplayLimits,
  ) => AutoplayAnswer;
  /** The player's stop of the run (W-61). */
  readonly stopAutoplay?: () => void;
  /** The player's seed for the next signed start (W-83), in the menu. */
  readonly seed?: SeedView;
};

/** The player's typed seed as the menu shows and sets it (W-83). */
export type SeedView = {
  /** The text the next bet will mix in, or none (random bytes alone). */
  readonly pending: () => string | undefined;
  /** The shell's `setPlayerSeed`: `false`, nothing changed, for a bad text. */
  readonly set: (text: string | undefined) => boolean;
};

/**
 * The evidence of the page's rounds (W-98): the round ids kept in this tab's
 * store, oldest first, and a round's evidence fragment, as the verify link and
 * the download carry it. Evidence is public data and never a key or a token.
 */
export type EvidenceView = {
  readonly rounds: () => readonly string[];
  readonly fragment: (roundId: string) => string | undefined;
};

/** The player's run limits, in base units of the bet's currency (W-61). */
export type AutoplayLimits = {
  /** "Stop if down by". */
  readonly lossLimit?: string;
  /** "Stop if up by": on the run's net profit. */
  readonly winLimit?: string;
};

/** What beginning a run answered the popover (W-61). */
export type AutoplayAnswer =
  | "begun"
  /** No loss limit where the rule requires one: nothing was sent. */
  | "loss-limit-required"
  /** The loss limit is below the bet: nothing was sent. */
  | "loss-limit-below-bet"
  /** Refused otherwise: shown as the generic error. */
  | "refused";

/** Which of the player's limits stopped the last run (W-61). */
export type AutoplayLimitStop = "loss-limit" | "win-limit";

/** The limit fields' text, and the vertical controller's mode and count. */
export type AutoplayDraft = {
  readonly loss: string;
  readonly win: string;
  readonly auto?: boolean;
  readonly count?: number;
};

/**
 * Autoplay as the bar shows it (W-61): the rule's counts, whether it requires a
 * loss limit, the run, and the limit that stopped the last run.
 */
export type AutoplayView = {
  readonly counts: readonly number[];
  /** The run cannot begin without a loss limit. */
  readonly requireLossLimit: boolean;
  /** A run goes: `left` starts are still to come. */
  readonly run?: { readonly left: number };
  /** The player's limit stopped the last run; cleared by the next start. */
  readonly limitStop?: AutoplayLimitStop;
  /** The limit fields' text as the player left it, in memory only. */
  readonly draft: () => AutoplayDraft;
  readonly keepDraft: (draft: AutoplayDraft) => void;
};

/** The session summary of the menu (RFC-005 section 8), kept in memory. */
export type SessionSummary = {
  /** Whole minutes since the session opened. */
  readonly minutes: number;
  /** Rounds played to their end. */
  readonly rounds: number;
};

/** The wallet delegation's place in the menu (W-64), when the menu opens. */
export type DelegationEntry =
  | { readonly kind: "none" }
  /** "Link a wallet": the consent dialog. */
  | { readonly kind: "link" }
  /** "Signing window open": focuses the open window. */
  | { readonly kind: "signing" }
  /** The line "Wallet linked for this session", with the wallet shortened. */
  | { readonly kind: "linked"; readonly wallet: string };

/** What the alert line shows of the delegation (W-69, W-71). */
export type DelegationAlert =
  | { readonly kind: "failed"; readonly reason: DelegationFailureReason }
  | {
      readonly kind: "refused";
      readonly code: DelegationRefusalCode;
      /** A "Sign again" attempt that failed, shown first. */
      readonly attempt?: DelegationFailureReason;
    };

/** The wallet delegation as the UI shows it (W-62 to W-71). */
export type DelegationView = {
  /** What changes the menu: the shell's state, and the wallet once linked. */
  readonly key: string;
  /** The menu's entry, read when the menu opens (W-64's four conditions). */
  readonly entry: () => DelegationEntry;
  readonly alert?: DelegationAlert;
  /** A delegated start's typed error other than W-71's: "Continue without". */
  readonly otherRefusal?: ProblemInput;
  /** The start control is disabled until the player chooses (W-71). */
  readonly holdsStart: boolean;
  /** Registrations so far; a new one is announced politely (W-69). */
  readonly linked: number;
  /** "Link a wallet", or "Sign again": the consent dialog (W-65). */
  readonly link: () => void;
  /** "Signing window open": the open window takes the focus (W-64). */
  readonly focusWindow: () => void;
  /** "Continue without" (W-71): the shell forgets the delegation. */
  readonly continueWithout: () => void;
  /** The menu opened: a failure's alert is dismissed (W-69). */
  readonly dismiss: () => void;
};

/** A usable free-bet grant as the bar shows it (W-74). */
export type ShownGrant = {
  readonly grantId: string;
  /** The bet of every round the grant funds: copied into the start. */
  readonly stake: ShownAmount;
  readonly usesRemaining: number;
};

/**
 * The free-bet switch as the bar shows it (W-74): the usable grants, the chosen
 * one, and whether the switch is on. Present only while the player has at least
 * one grant.
 */
export type FreeBetView = {
  /** The usable grants, the server's order; never empty. */
  readonly grants: readonly ShownGrant[];
  /** The chosen grant: one of `grants`. */
  readonly chosen: ShownGrant;
  readonly on: boolean;
  readonly toggle: (on: boolean) => void;
  readonly choose: (grantId: string) => void;
};

/**
 * A released round's result as the status slot shows it (W-100): the round's
 * own Snapshot with the shell's result in its place, and the shell's checks of
 * that round; a round the page gave up, or one that ended at its receipt, has a
 * note in place of a result.
 */
export type OverlapResult = {
  readonly roundId: string;
  readonly snapshot: SnapshotInput;
  readonly check: RoundCheck;
  /** The round was given up (RFC-011 section B): the note says so. */
  readonly givenUp?: true;
  /**
   * The round ended at its receipt with no result (RFC-011 section D): its
   * Snapshot keeps its real status; the bar shows "Round over" with no amount,
   * the balance as updating, and the verify link to check it.
   */
  readonly endedAtReceipt?: true;
  /**
   * The engine refused the round's start as late (W-86): shown canceled with
   * W-86's line (the stake is returned), its round id, and its verify link.
   */
  readonly refusedLate?: true;
  /**
   * A round of a press of several rounds (W-104): what that press's rounds
   * shown so far, this one's included, paid and staked in all (press-total.ts).
   * The result shows the sum, worded against the stakes.
   */
  readonly total?: {
    readonly payout: ShownAmount;
    readonly stake: { readonly value: string; readonly unit: string };
  };
};

/**
 * Overlapping book rounds (W-100), once the game declared `overlap`: whether
 * the rounds in flight hold every place of the depth, the result the status
 * slot shows for its least time, and the page's ended rounds for the menu's
 * list (ids only, newest first; no amount).
 */
export type OverlapView = {
  /** The shell refuses a bet now: every place of the depth is taken. */
  readonly full: boolean;
  /** The shell refuses a free bet now: a round is in flight (W-74, W-100). */
  readonly fullForFree: boolean;
  /** The places of the depth still free (the shell's count, queued ones too). */
  readonly places?: number;
  readonly depth?: number;
  readonly result?: OverlapResult;
  readonly recent: () => readonly string[];
};

export type ViewOptions = {
  readonly intents: Intents;
  /** The environment's `verifyBaseUrl`; no verify link without it. */
  readonly verifyBaseUrl?: string;
  /**
   * The lobby and deposit rules (W-49e), once the operator gate opened (after
   * `welcome`, or standalone); no lobby or deposit control without them.
   */
  readonly links?: LinkRules;
  /**
   * A start or cash-out call is in flight: leaving would end the session before
   * its answer, so no lobby or deposit is offered (W-49f).
   */
  readonly calling?: true;
  /** Autoplay, when the environment configuration turns it on (W-61). */
  readonly autoplay?: AutoplayView;
  /** The session summary, read when the menu opens (RFC-005 section 8). */
  readonly summary?: () => SessionSummary;
  /** The wallet delegation, once a session with a signing page opened. */
  readonly delegation?: DelegationView;
  /** The free-bet switch, while the player has a usable grant (W-74). */
  readonly freeBet?: FreeBetView;
  /** The tab's kept evidence, for the verify link and the download (W-98). */
  readonly evidence?: EvidenceView;
  /** The bar's turbo button, for a game that declared `turbo`. */
  readonly settings?: SettingsView;
  /** The menu's Sound switch, for a game that declared `sound`. */
  readonly sound?: SoundView;
  /** Overlapping book rounds, for a game that declared `overlap` (W-100). */
  readonly overlap?: OverlapView;
} & ColumnOptions;

/**
 * Why the state changed: only a player's own action moves focus (W-46). `pick`
 * is the player's pick in the game frame: like `player`, except that an error
 * it is answered with keeps the focus in the frame while the frame stays
 * playable (W-46, W-58).
 */
export type ChangeCause = "poll" | "player" | "pick";

/**
 * Whether the next bet waits (W-31, W-100): while a run of autoplay plays, and
 * while a start call is in flight; with overlapping book rounds, only while the
 * shell would refuse the bet: every place of the depth is taken, or, with the
 * free-bet switch on, a round is in flight or a start call is.
 */
export const betBusy = (options: ViewOptions): boolean => {
  if (options.autoplay?.run !== undefined) return true;
  const { overlap } = options;
  if (overlap === undefined) return options.calling === true;
  const free = options.freeBet?.on === true;
  return (
    overlap.full || (free && (overlap.fullForFree || options.calling === true))
  );
};
