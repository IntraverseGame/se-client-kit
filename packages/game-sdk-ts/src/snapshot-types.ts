// The game's copy of a validated Snapshot (W-38's allow-list): built by the
// Wrapper field by field, so it carries no proofs, no session id, no links, no
// amounts, and no personalization. It is not an `se.snapshot/2` document.

import type { RoundStatus } from "./vocabulary.ts";

/** One step of the game's copy of a Snapshot. */
export type GameStep = {
  /** The step's index, the `step` a pick names. */
  readonly index: number;
  /** How many options the step offers; a pick's `option` is below it. */
  readonly optionCount: number;
  /** The step's display multiplier: never money. */
  readonly multiplier: number;
  /** The option picked in this step, once one was. */
  readonly selectedIndex?: number;
  /** The losing option, once the step was revealed. */
  readonly losingIndex?: number;
};

/**
 * The game's copy of a validated Snapshot of the `steps` presentation: only the
 * allow-listed fields.
 */
export type GameSnapshot = {
  /** Orders the copies: a lower one is never sent after a higher one. */
  readonly version: number;
  readonly presentation: "steps";
  readonly status: RoundStatus;
  /** Present when the round's time limit ended it. */
  readonly closeReason?: "expired";
  /** The round's id, a lowercase UUIDv7. */
  readonly roundId?: string;
  /** The current step's index. */
  readonly step?: number;
  /** The round's current display multiplier: never money. */
  readonly currentMultiplier?: number;
  readonly context: {
    readonly language: string;
    readonly device: "desktop" | "mobile";
    readonly theme: { readonly appearance?: "dark" | "light" };
  };
  readonly config: {
    readonly kind: "steps";
    readonly steps: readonly GameStep[];
  };
};

/**
 * A JSON value of a book event's `data`, as the game receives it: data only,
 * never an object of the Wrapper's.
 */
export type GameJsonValue =
  | null
  | boolean
  | number
  | string
  | readonly GameJsonValue[]
  | GameEventData;

/**
 * A book event's `data`: a JSON object whose shape is the game's math
 * package's. The kit reads none of it; the game shows or plays it.
 */
export type GameEventData = { readonly [member: string]: GameJsonValue };

/** One event of the drawn book, in order. */
export type GameBookEvent = {
  readonly index: number;
  /** The math package's event type, 1 to 64 characters. */
  readonly type: string;
  readonly data?: GameEventData;
};

/** The drawn book of a `won` or `lost` book round, to play back. */
export type GameBookDraw = {
  /** The drawn row of the game's math package. */
  readonly index: number;
  /** The row's display multiplier: never money. */
  readonly payoutMultiplier: number;
  readonly events: readonly GameBookEvent[];
};

/**
 * The game's copy of a validated Snapshot of the `playback` presentation (a
 * book round): only the allow-listed fields. It has no `packageHash`, no RTP,
 * no payout, and no amount. `config.draw` is present only on `won` and `lost`.
 */
export type GamePlaybackSnapshot = {
  readonly version: number;
  readonly presentation: "playback";
  readonly status: RoundStatus;
  readonly closeReason?: "expired";
  readonly roundId?: string;
  readonly context: GameSnapshot["context"];
  readonly config: {
    readonly kind: "book";
    /** The mode the round plays (the game version's base mode). */
    readonly model: string;
    readonly draw?: GameBookDraw;
  };
};
