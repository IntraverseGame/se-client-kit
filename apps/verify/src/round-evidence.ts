// The round's public evidence as the page works on it (V-6 to V-13): the typed
// value `verify-api.ts` returns once a verify API body validates
// (`RoundVerification` of the vendored verify API document). Nothing here
// parses; the names are the page's own, and `verify-api.ts` maps the
// document's fields to them. Amounts are `bigint` (base units), never a number.

import type { SeedRoundFields } from "./round-evidence-seed.ts";
import type {
  CloseAuthorizationEvidence,
  ReceivedStartEvidence,
  SignedStartEvidence,
} from "./round-evidence-start.ts";

export type RoundStatus =
  | "idle"
  | "starting"
  | "active"
  | "resolving"
  | "won"
  | "lost"
  | "canceled";

export type ZkProofEvidence = {
  readonly status: string;
  readonly verifiedBy?: string | undefined;
  /** Shown as text, never followed (V-13). */
  readonly proofLink?: string | undefined;
};

export type NewRoundEvidence = {
  readonly roundId: string;
  readonly playerRef: string;
  readonly currency: string;
  /** Base units, read as `bigint` (never a `number`). */
  readonly betAmount: bigint;
  readonly gameId: number;
  readonly gameVersion: number;
  readonly circuitVersion: number;
  readonly roundSecretHash: string;
  readonly randomnessTarget: string;
  readonly actionKey: string;
  readonly payoutTermsHash: string;
};

export type CreateRoundAuthEvidence = {
  readonly newRound: NewRoundEvidence;
  readonly entropyChainId: number;
  readonly prepareWindow: number;
  readonly expiry: string;
  /** The EIP-712 domain the authorization is claimed to be signed under. */
  readonly domain: {
    readonly chainId: number;
    readonly verifyingContract: string;
  };
  readonly signer: string;
  readonly signature: string;
};

/** One node of the game's payout terms: the shape the page tests (A-3). */
export type TermsNodeEvidence = {
  readonly options: number;
  readonly losers: number;
  /** The nodes reachable after surviving this one; empty for a last node. */
  readonly next: readonly number[];
};

/**
 * One step the round played, from `recomputed.steps` (the API's replay): its
 * node, the node's option count, the pick, and the losers the replay names.
 */
export type StepEvidence = {
  /** The node's index in `game.terms.nodes`. */
  readonly node: number;
  readonly optionCount: number;
  readonly selectedIndex?: number | undefined;
  /** The step's losing options as the replay lists them (`k` of them). */
  readonly losers: readonly number[];
};

export type PayoutEvidence = {
  /**
   * The amount in the currency's units, written by this page from the base
   * units and `decimals` (V-6). Compared with check 7's recomputed payout on a
   * one-step, two-option `won` or `lost` round (OQ-B9); shown, not checked,
   * otherwise (V-13).
   */
  readonly formatted: string;
  /** Base units, read as `bigint` (never a `number`). */
  readonly value: bigint;
  readonly unit: string;
};

/** The round's bet (`bet`): base units, with the decimals and currency. */
export type BetEvidence = {
  /** Base units, read as `bigint` (never a `number`). */
  readonly value: bigint;
  readonly decimals: number;
  readonly currency: string;
};

/**
 * `game.terms` beside its nodes: what Coin Flip's payout is computed from
 * (check 7). Not tied to the signed `payoutTermsHash` by this page (V-13).
 */
export type PayoutTermsEvidence = {
  /** The house edge as a fraction of 10^18, base-10 text as the body has it. */
  readonly houseEdgeWad: string;
  /** The multiplier cap in thousandths. */
  readonly maxMultiplierMilli: number;
};

export type RandomnessProofEvidence = {
  readonly source: string;
  readonly blockNumber: bigint;
  readonly blockValue?: string | undefined;
  readonly blockExplorerUrl?: string | undefined;
  readonly roundSecretHash: string;
  readonly roundSecret?: string | undefined;
  readonly zkProof?: ZkProofEvidence | undefined;
};

export type FairnessProofEvidence = {
  readonly seedHash: string;
  readonly readyHash?: string | undefined;
  readonly seed?: string | undefined;
  readonly zkProof?: ZkProofEvidence | undefined;
};

export type RecordEvidence = {
  readonly chainId: number;
  readonly txHash: string;
  readonly explorerUrl?: string | undefined;
};

/** A row of a book mode's table and what it pays (`DrawnRow`, V-21). */
export type DrawnRowEvidence = {
  /** The row, 0-based in the table's order; `bigint`, never a `number`. */
  readonly index: bigint;
  /** The multiplier in thousandths of the base bet, base-10 text. */
  readonly multiplierMilli: string;
};

/** A row of `book.table` (`BookTableRow`, V-21), each value base-10 text. */
export type TableRowEvidence = {
  readonly id: string;
  readonly weight: string;
  readonly multiplierMilli: string;
};

/**
 * A book round's own evidence (`BookVerification`, V-18 to V-21), with what a
 * book round's checks read that a config round reads elsewhere. Of it, the seed
 * is recomputed (check 7), and the drawn row and the table's commitments are
 * (check 8) when the table is present; the rest is shown, not checked (V-13).
 */
export type BookEvidence = {
  /** `book.mode`, shown as text. */
  readonly mode: string;
  /** `book.drawn`: the row the round drew, as the API recorded it. */
  readonly drawn?: DrawnRowEvidence | undefined;
  /** `book.cost`, a whole number or a fraction, kept as its text. */
  readonly cost?: string | undefined;
  readonly merkleRoot?: string | undefined;
  /**
   * `book.table`: every row in table order, the row's position being its index.
   * Absent when the body carries none (a table of more than 250,000 rows).
   */
  readonly table?: readonly TableRowEvidence[] | undefined;
  readonly entryCount?: bigint | undefined;
  readonly totalWeight?: bigint | undefined;
  /** `game.packageHash`. */
  readonly packageHash: string;
  /**
   * `recomputed.draw`: the API's own redraw, never the page's result; compared
   * with `drawn` for consistency only (check 8).
   */
  readonly apiDraw?: DrawnRowEvidence | undefined;
  /** `actionKey` and `resultHash`: check 11 (V-24); the rest unchecked. */
  readonly actionKey?: string | undefined;
  readonly resultHash?: string | undefined;
  readonly createdHash?: string | undefined;
  readonly registry?:
    | { readonly chainId: string; readonly verifyingContract: string }
    | undefined;
  /** `entropy.chainId`, compared with the pinned chain id (check 6). */
  readonly entropyChainId?: number | undefined;
  /**
   * `reveal.seed`. A book round carries no `seedHash` (so no `fairnessProof`)
   * as a rule, and check 7 still compares its seed.
   */
  readonly seed?: string | undefined;
};

/**
 * The player's wallet's key delegation (`keyDelegation`, V-22): the wallet's
 * signature of the round's action key, its session, and its expiry, with the
 * notice it signed. Its `domain` is fixed by the document and not kept.
 */
export type KeyDelegationEvidence = {
  readonly wallet: string;
  readonly actionKey: string;
  /** The session as `bytes32`, used as it is (the page has no session). */
  readonly sessionId: string;
  /** Unix seconds: a time, never an amount. */
  readonly expiry: number;
  readonly noticeId: string;
  readonly noticeHash: string;
  /** The signed text, shown as text, never markup. */
  readonly notice: string;
  readonly signature: string;
  /** Unix seconds: the engine's statement, shown as given (V-13). */
  readonly acceptedAt: number;
};

/**
 * One signed action (`SignedAction`, V-23): the kind it was signed as, its text
 * and path, the transcript head it was signed over, and its signature. Shown as
 * text, never markup.
 */
export type SignedActionEvidence = {
  /** From 1. */
  readonly sequence: number;
  readonly kind: "action" | "cash_out" | "cancel";
  readonly action: string;
  /** Integers 0 to 255. */
  readonly path: readonly number[];
  readonly previous: string;
  readonly signature: string;
};

/** The round's public evidence, from the verify API's `RoundVerification`. */
export type RoundEvidence = {
  readonly roundId: string;
  /** `kernel.version`: the kernel version the round used (V-12a). */
  readonly kernelVersion: number;
  readonly status: RoundStatus;
  readonly closeReason?: string | undefined;
  /**
   * An `idle` round that will not be played: `voided` (it carries a
   * `voidReason`) or `refused` (a `rejectCode`, refused before any money
   * moved). The reason itself is not kept: the page does not show it.
   */
  readonly closure?: "voided" | "refused" | undefined;
  readonly payout?: PayoutEvidence | undefined;
  /** `shape`: the config shape chosen at the start; empty when the terms fix it. */
  readonly shape: readonly number[];
  /** `game.terms.nodes`; empty for a book round, which has no terms (V-18). */
  readonly terms: readonly TermsNodeEvidence[];
  /**
   * `game.terms`' house edge and multiplier cap (check 7's payout); a config
   * round always has them, a book round never (V-18).
   */
  readonly payoutTerms?: PayoutTermsEvidence | undefined;
  /** `bet` (check 7's payout). */
  readonly bet?: BetEvidence | undefined;
  /** The steps the kernel's replay played (`recomputed.steps`), by the API. */
  readonly steps: readonly StepEvidence[];
  /** Whether the body carries `recomputed` (the replay item 9 compares with). */
  readonly hasReplay: boolean;
  /**
   * The entropy block and the round-secret commitment; absent when the round is
   * not bound to a block yet, or never was.
   */
  readonly randomnessProof?: RandomnessProofEvidence | undefined;
  readonly fairnessProof?: FairnessProofEvidence | undefined;
  readonly createRoundAuth?: CreateRoundAuthEvidence | undefined;
  readonly record?: RecordEvidence | undefined;
  /** `actions`: the accepted signed actions, in order (check 10, V-23). */
  readonly actions: readonly SignedActionEvidence[];
  /** `transcriptHash`: the struct hash of the last signed action. */
  readonly transcriptHash?: string | undefined;
  /** Set for a book round only: a body that carries `book` (V-18). */
  readonly book?: BookEvidence | undefined;
  /** Set for a config round started with a key delegation only (V-22). */
  readonly keyDelegation?: KeyDelegationEvidence | undefined;
  /** Check 10's item 10 reads `closeAuthorization`; the rest is carried. */
  readonly closeAuthorization?: CloseAuthorizationEvidence | undefined;
  readonly signedStart?: SignedStartEvidence | undefined;
  readonly receivedStarts?: readonly ReceivedStartEvidence[] | undefined;
  readonly startRefusal?: string | undefined;
} & SeedRoundFields;

/**
 * A one-step, two-option config round with one loser, the shape whose status
 * and payout the page recomputes from the signed move alone (A-3); any other
 * shape gets them over the signed path (check 7, #290). It reads the game's
 * payout terms (one last node of two options of which one loses) and the config
 * shape (empty, or the two options); no game is named.
 */
export const isOneStepTwoOptions = (evidence: RoundEvidence): boolean => {
  const [node] = evidence.terms;
  return (
    evidence.terms.length === 1 &&
    node?.options === 2 &&
    node.losers === 1 &&
    node.next.length === 0 &&
    (evidence.shape.length === 0 ||
      (evidence.shape.length === 1 && evidence.shape[0] === 2))
  );
};
