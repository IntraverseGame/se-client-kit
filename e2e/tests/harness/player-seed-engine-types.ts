// The types of the player-seed engine (player-seed-engine.ts).

import type { Answer } from "./fake-play-wire.ts";
import type { Reveal, Stage } from "./player-seed-snapshot.ts";

export type Json = Readonly<Record<string, unknown>>;

/** A received body: as it came, in its JSON text. */
export type Received = { readonly body: unknown; readonly text: string };

export type EngineStage =
  | "idle"
  | "waiting"
  | "accepted"
  | "over"
  | "cancelled";

/** The receipt the engine answers the first start with. */
export type ReceiptMode = "accepted" | "late" | "seed-mismatch";

export type SeededEngine = {
  readonly getSnapshot: Answer<"getSnapshot">;
  readonly startRound: Answer<"startRound">;
  readonly submitPlayerStart: Answer<"submitPlayerStart">;
  readonly continueRound: Answer<"continueRound">;
  readonly stage: () => EngineStage;
  /** The `version` of the latest Snapshot the engine answered (W-29). */
  readonly version: () => number;
  /** Every bet's body, in order of arrival. */
  readonly bets: () => readonly unknown[];
  /** Every distinct start received, in order; a resend is not a new start. */
  readonly starts: () => readonly Received[];
  /** Every send of a start, resends included. */
  readonly sends: () => number;
  /**
   * The next `count` answers of the bet (its repeats, as the transport makes
   * them) are lost; the round is made by the first, or is not.
   */
  readonly loseBetAnswer: (roundMade: boolean, count?: number) => void;
  /** The next `count` sends of a start get no answer, taken or not. */
  readonly loseStartAnswers: (
    count: number,
    how: "network-failure" | "unavailable",
    taken: boolean,
  ) => void;
  /** Every start is answered `503` and never taken: no receipt ever comes. */
  readonly noReceipt: () => void;
  /** Starts are answered with the receipt again (after `noReceipt`). */
  readonly answerReceipts: () => void;
  /**
   * Changes every Snapshot the engine shows from now on (the rows of a steps
   * game): `edit` gets the document and its stage.
   */
  readonly shapeSnapshots: (
    edit: (document: Record<string, unknown>, stage: Stage) => void,
  ) => void;
  /** Every read is `idle` from now on: a session of another page's round. */
  readonly hideRound: () => void;
  readonly receipt: (mode: ReceiptMode) => void;
  /** The commitment the engine shows from now on (a tampered one). */
  readonly commitmentAs: (commitment: Json) => void;
  readonly revealAs: (reveal: Reveal) => void;
  /**
   * The round ends `lost` instead of `won` (a book round at its start's
   * answer).
   */
  readonly loseTheRound: () => void;
};
