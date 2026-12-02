// The verify API body's close authorization and signed-start fields as the page
// holds them (V-23, V-24), apart from the round's other evidence
// (`round-evidence.ts`). Amounts are `bigint`, and a stake or a slot stays
// base-10 text, never a `number`. The close authorization is checked by check
// 10's item 10; the signed start by checks 5 to 7 and 11 (V-24); the received
// starts are carried.

import type { PayoutEvidence } from "./round-evidence.ts";

/**
 * The engine's signed statement of the round's close (`closeAuthorization`,
 * V-23): carried as the document gives it and checked by check 10's item 10.
 * The payout is shown as a payout is; the hashes, the expiry, and the signature
 * are as sent.
 */
export type CloseAuthorizationEvidence = {
  readonly payout: PayoutEvidence;
  readonly expired: boolean;
  readonly resultHash: string;
  /** The struct hash of the last action; 32 zero bytes with none. */
  readonly lastActionHash: string;
  /** Unix seconds: a time, never an amount. */
  readonly expiry: number;
  readonly signature: string;
};

/**
 * A signed start of a book round (`PlayerStart`, V-24): every value as the
 * document spells it, text for the stake and the slot (never a `number`).
 */
export type PlayerStartEvidence = {
  readonly round: string;
  readonly session: string;
  readonly currency: string;
  /** Base units, base-10 text of at most 39 digits. */
  readonly stake: string;
  readonly secretHash: string;
  readonly clientSeed: string;
  readonly cluster: string;
  /** Base-10 text of at most 20 digits. */
  readonly slot: string;
  readonly blockhash: string;
  /** 0 to 255. */
  readonly slotSource: number;
};

/** A signed start and its signature (`signedStart`, V-24). */
export type SignedStartEvidence = {
  readonly playerStart: PlayerStartEvidence;
  readonly signature: string;
};

/** A start the engine received (`receivedStarts[]`, V-24), with its refusal. */
export type ReceivedStartEvidence = SignedStartEvidence & {
  /** Absent for the bound start. */
  readonly code?: string | undefined;
};
