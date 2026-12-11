// What a check of the page returns, for the page to show (V-6 to V-8, V-13):
// every comparison with the two values compared, and a status that never
// stands in for a result the page did not establish.

import type { Comparison } from "./fairness-checks.ts";

/**
 * The name of check 7's status comparison: the verdict reads its presence as
 * "check 7 recomputed the status" (V-6, V-8).
 */
export const STATUS_COMPARISON = "status";

/**
 * The name of check 7's payout comparison: its `recomputed` is the payout the
 * page wrote, which check 10's close authorization is compared with (V-23).
 */
export const PAYOUT_COMPARISON = "payout";

/**
 * The checks of V-12, V-19, V-22, and V-24, by their number; 8 is a book
 * round's only, and 9 a delegated config round's only, and 10 a config round's
 * signed actions, and 11 a signed-start book round's signed start.
 */
export type CheckId =
  | 1
  | 2
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8
  | 9
  | 10
  | 11
  | 12
  | 13
  | 14
  | 15
  | 16
  | 17
  | 18
  | 19
  | 20;

export type CheckStatus =
  /** Every comparison matches. */
  | "matches"
  /** At least one comparison does not match, or an input is absent or refused. */
  | "mismatch"
  /**
   * The check did not run, or took a stored value as given; `note` says why
   * (V-13).
   */
  | "not-checked"
  /**
   * The check has nothing to check for this kind of round, with the reason in
   * `note` (a book round's checks 2 to 4, V-19). Never shown or counted as
   * passed.
   */
  | "not-applicable";

/** A labelled value, e.g. `created`, or what one RPC endpoint answered. */
export type Detail = { readonly label: string; readonly value: string };

/** Check 9 only: what the page shows of the round's key delegation (V-22). */
export type DelegationShown = {
  /** As published: lowercase, in full. */
  readonly wallet: string;
  /** The signed text, shown as text, never markup. */
  readonly notice: string;
  readonly noticeId: string;
  /** The notice's status in this page's list, or `unlisted` (item 5). */
  readonly listed: "approved" | "pending" | "retired" | "unlisted";
  /** Unix seconds. */
  readonly expiry: number;
  /** Unix seconds: the engine's statement, shown as given (V-13). */
  readonly acceptedAt: number;
};

/** One signed action as check 10 lists it: its row, and who signed it. */
export type ActionRowShown = {
  readonly sequence: number;
  readonly kind: string;
  /** The signed text, shown as text, never markup. */
  readonly text: string;
  /**
   * `key`: the signature recovers to the round's action key. `other`: it
   * recovers to `recovered`, or is refused (`undefined`). `unchecked`: the list
   * is over the limit and no signature was recovered.
   */
  readonly signedBy: "key" | "other" | "unchecked";
  readonly recovered?: string | undefined;
};

/** Check 10 only: what the page shows of the signed actions (V-23). */
export type ActionsShown = {
  /** The round's action key, lowercase, as signed in `newRound`. */
  readonly key: string;
  /** How many actions the body carries. */
  readonly total: number;
  /** At most `MAX_DISPLAYED_ACTIONS` rows, the first ones. */
  readonly rows: readonly ActionRowShown[];
  /**
   * The engine's signed close statement names the last action (its signature
   * and `lastActionHash` match): the list is complete (V-6, V-23).
   */
  readonly complete: boolean;
  /**
   * The path the signed actions played, when items 5 to 7 matched: at most
   * `MAX_DISPLAYED_ACTIONS` steps, the first ones, of `playedTotal`.
   */
  readonly played?: readonly {
    readonly node: number;
    readonly option: number;
  }[];
  readonly playedTotal?: number;
};

export type CheckResult = {
  readonly id: CheckId;
  /** A short name, e.g. "Block N". */
  readonly title: string;
  readonly status: CheckStatus;
  readonly comparisons: readonly Comparison[];
  /** Plain English, as text: why the status is what it is, when it needs words. */
  readonly note?: string | undefined;
  /** Items the check did not run, each with why: never in the panel (V-30). */
  readonly unchecked?: readonly string[] | undefined;
  /** What it could not read or does not establish: never in the panel (V-30). */
  readonly caveats?: readonly string[] | undefined;
  /** Labelled values the check recomputed or read, shown as text. */
  readonly details?: readonly Detail[] | undefined;
  /** Check 6 only: the block in a public explorer (a link the page builds). */
  readonly explorerUrl?: string | undefined;
  /** Check 9 only: the delegation, as the page shows it (V-22). */
  readonly delegation?: DelegationShown | undefined;
  /** Check 10 only: the signed actions, as the page shows them (V-23). */
  readonly actions?: ActionsShown | undefined;
  /**
   * Check 7 only: the losers it derived for each played step, which check 10
   * reads to say what the actions end with (V-23).
   */
  readonly losers?: readonly (readonly number[])[] | undefined;
};

export const CHECK_TITLES: Readonly<Record<CheckId, string>> = {
  1: "Round id",
  2: "Entropy target",
  3: "The backend's signature",
  4: "Ready evidence",
  5: "Commitment and reveal",
  6: "Block N",
  7: "Seed and outcome",
  8: "The draw",
  9: "Wallet link",
  10: "Signed actions",
  11: "Signed start",
  12: "Commitment",
  13: "Start",
  14: "Seed parts",
  15: "Receipt",
  16: "Secret",
  17: "Result",
  18: "Refused round",
  19: "Evidence",
  20: "Record",
};

export const compare = (
  name: string,
  recomputed: string | undefined,
  evidence?: string,
): Comparison => ({
  name,
  recomputed,
  evidence,
  matches: recomputed !== undefined && recomputed === evidence,
});

/** A result whose status follows its comparisons. */
export const settled = (
  id: CheckId,
  comparisons: readonly Comparison[],
  extra: Pick<
    CheckResult,
    | "note"
    | "unchecked"
    | "caveats"
    | "details"
    | "delegation"
    | "actions"
    | "losers"
  > = {},
): CheckResult => ({
  id,
  title: CHECK_TITLES[id],
  status: comparisons.every(c => c.matches) ? "matches" : "mismatch",
  comparisons,
  ...extra,
});

export const notChecked = (id: CheckId, note: string): CheckResult => ({
  id,
  title: CHECK_TITLES[id],
  status: "not-checked",
  comparisons: [],
  note,
});

export const notApplicable = (id: CheckId, note: string): CheckResult => ({
  id,
  title: CHECK_TITLES[id],
  status: "not-applicable",
  comparisons: [],
  note,
});

const NO_REVEALS =
  "A canceled round that revealed nothing has nothing to recompute.";

/** Checks 5 and 7 of a canceled round that carries no reveal (V-12, V-19). */
export const noReveals = (): [CheckResult, CheckResult] => [
  notApplicable(5, NO_REVEALS),
  notApplicable(7, NO_REVEALS),
];

/**
 * Check 6 beside checks 5 and 7: with no reveal and no block value there is no
 * seed to derive, so a block value is not needed either.
 */
export const blockWithReveals = (
  block: CheckResult,
  commitments: CheckResult,
  agreed: unknown,
): CheckResult =>
  commitments.status === "not-applicable" && agreed === undefined
    ? notApplicable(6, NO_REVEALS)
    : block;

/** `result` with `more` compared too: a mismatch among them fails it. */
export const adding = (
  result: CheckResult,
  more: readonly Comparison[],
): CheckResult => {
  const comparisons = [...result.comparisons, ...more];
  return more.every(c => c.matches)
    ? { ...result, comparisons }
    : { ...result, status: "mismatch", comparisons };
};
