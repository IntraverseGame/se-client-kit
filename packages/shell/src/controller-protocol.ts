import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

// The controller protocol `se.controller/1` (W-38): the closed message set
// between the Wrapper and the game, and the allow-list that builds the game's
// copy of a Snapshot. The copy is built field by field from the allow-list,
// never by removing fields, so a field the schema adds later never reaches the
// game until this list names it. The parser of what the game sends is in
// `game-message.ts`.

/** The protocol's name and version, carried by every message. */
export const CONTROLLER_SCHEMA = "se.controller/1";

/** A presentation the game can declare (the Snapshot schema's list). */
export type Presentation = "steps" | "playback";

/** A round status the game can declare (the Snapshot schema's list). */
export type RoundStatus =
  | "idle"
  | "starting"
  | "active"
  | "resolving"
  | "won"
  | "lost"
  | "canceled";

export const PRESENTATIONS: ReadonlySet<string> = new Set<Presentation>([
  "steps",
  "playback",
]);

/** Every status, in the schema's order. A game must declare all seven. */
export const ROUND_STATUSES: readonly RoundStatus[] = Object.freeze([
  "idle",
  "starting",
  "active",
  "resolving",
  "won",
  "lost",
  "canceled",
] as const);

export const STATUSES: ReadonlySet<string> = new Set(ROUND_STATUSES);

/**
 * A capability a game may declare in its `hello` (RFC-005, W-38): a closed list
 * that grows only with the spec. `inset`: the game draws its scene under the
 * Wrapper's bar and keeps its own interface above the band the `layout` message
 * names. `turbo` (RFC-010, ADR-017): the game honours the player's turbo
 * switch, which the `settings` message carries. `overlap` (RFC-011, ADR-018):
 * the game can be given book rounds back to back, keys its playback by
 * `roundId`, and compares `version` only within one round; the `rounds` message
 * acknowledges it.
 */
export type GameCapability = "inset" | "turbo" | "overlap";

export const CAPABILITIES: ReadonlySet<string> = new Set<GameCapability>([
  "inset",
  "turbo",
  "overlap",
]);

/** Why an `action` request was not accepted: a closed list, never a message. */
export type RejectReason = "not_legal" | "not_active" | "busy" | "invalid";

/** Game to Wrapper: the game's capabilities. */
export type HelloMessage = {
  readonly schema: typeof CONTROLLER_SCHEMA;
  readonly type: "hello";
  readonly presentations: readonly Presentation[];
  readonly statuses: readonly RoundStatus[];
  /**
   * Optional: a non-empty array, with no repeats, of capabilities from the
   * closed list; an unknown one fails the `hello` (W-38).
   */
  readonly capabilities?: readonly GameCapability[];
};

/** A pick: the step (its `Step.index`) and the option chosen in it. */
export type Pick = {
  readonly step: number;
  readonly option: number;
};

/** Game to Wrapper: a pick request. It is not an action (W-23). */
export type ActionMessage = {
  readonly schema: typeof CONTROLLER_SCHEMA;
  readonly type: "action";
  /** 1 to 64 characters from `[A-Za-z0-9_-]`, chosen by the game. */
  readonly id: string;
  readonly verb: "pick";
  readonly args: Pick;
};

/** One step of the game's copy of a Snapshot. */
export type GameStep = {
  readonly index: number;
  readonly optionCount: number;
  readonly multiplier: number;
  readonly selectedIndex?: number;
  readonly losingIndex?: number;
};

/**
 * The game's copy of a validated Snapshot of the `steps` presentation: only the
 * allow-listed fields. It has no proofs, no session id, no links, no amounts,
 * and no personalization; it is not an `se.snapshot/1` document.
 */
export type GameSnapshot = {
  readonly version: number;
  readonly presentation: "steps";
  readonly status: RoundStatus;
  readonly closeReason?: "expired";
  readonly roundId?: string;
  readonly step?: number;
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
 * A book event's `data`: a JSON object whose shape is the math package's. The
 * kit reads none of it; the game shows or plays it.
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
  /** The row's display multiplier: never money (W-34, W-54). */
  readonly payoutMultiplier: number;
  readonly events: readonly GameBookEvent[];
};

/**
 * The game's copy of a validated Snapshot of the `playback` presentation (a
 * book round, W-50 to W-56): only the allow-listed fields (W-38). It has no
 * proofs, no `packageHash`, no RTP, no payout, no amount, and no
 * personalization; it is not an `se.snapshot/1` document. `config.draw` is
 * present only when the Snapshot has it (`won` and `lost`).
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

/** Wrapper to game: a Snapshot that passed W-28, as its allow-listed copy. */
export type SnapshotMessage = {
  readonly schema: typeof CONTROLLER_SCHEMA;
  readonly type: "snapshot";
  readonly snapshot: GameSnapshot | GamePlaybackSnapshot;
};

/** Wrapper to game: an `action` request that was not accepted. */
export type RejectMessage = {
  readonly schema: typeof CONTROLLER_SCHEMA;
  readonly type: "reject";
  readonly id: string;
  readonly reason: RejectReason;
};

/**
 * Wrapper to game, only to a game whose accepted `hello` declared `inset`: the
 * height of the band the Wrapper's bar covers from the frame's bottom, in whole
 * CSS pixels (0 when the bar docks below the frame). Sent right after that
 * `hello` is accepted (after the `snapshot` due then, if any), which
 * acknowledges the capability, and again whenever the value changes (W-38).
 */
export type LayoutMessage = {
  readonly schema: typeof CONTROLLER_SCHEMA;
  readonly type: "layout";
  readonly insetBottom: number;
};

/**
 * Wrapper to game, only to a game whose accepted `hello` declared `turbo`
 * (RFC-010): the player's turbo switch. Sent right after that `hello` is
 * accepted (after the `snapshot` and the `layout` due then, if any), and again
 * whenever it changes (W-38).
 */
export type SettingsMessage = {
  readonly schema: typeof CONTROLLER_SCHEMA;
  readonly type: "settings";
  readonly turbo: boolean;
};

/**
 * Wrapper to game, only to a game whose accepted `hello` declared `overlap`
 * (ADR-018): the most rounds the page keeps in flight, an integer ≥ 1 (8 for
 * book rounds, else 1). Sent once, right after the first `snapshot` message
 * that follows that `hello` (W-38).
 */
export type RoundsMessage = {
  readonly schema: typeof CONTROLLER_SCHEMA;
  readonly type: "rounds";
  readonly depth: number;
};

/** A message the game may send. */
export type GameMessage = HelloMessage | ActionMessage;

/** A message the Wrapper sends to the game. */
export type WrapperMessage =
  | SnapshotMessage
  | RejectMessage
  | LayoutMessage
  | SettingsMessage
  | RoundsMessage;

const gameStep = (step: {
  readonly index: number;
  readonly optionCount: number;
  readonly multiplier: number;
  readonly selectedIndex?: number;
  readonly losingIndex?: number;
}): GameStep =>
  Object.freeze({
    index: step.index,
    optionCount: step.optionCount,
    multiplier: step.multiplier,
    ...(step.selectedIndex === undefined
      ? {}
      : { selectedIndex: step.selectedIndex }),
    ...(step.losingIndex === undefined
      ? {}
      : { losingIndex: step.losingIndex }),
  });

/**
 * The game's `steps` copy of a validated Snapshot, built from the allow-list
 * only (W-38). A `playback` Snapshot has no `steps` copy (`undefined`): its
 * copy is `toPlaybackCopy`'s (playback-copy.ts).
 */
export const toGameSnapshot = (
  snapshot: ValidSnapshotV2,
): GameSnapshot | undefined => {
  if (snapshot.presentation !== "steps" || snapshot.config.kind !== "steps") {
    return undefined;
  }
  const { appearance } = snapshot.context.theme;
  return Object.freeze({
    version: snapshot.version,
    presentation: "steps",
    status: snapshot.status,
    ...(snapshot.closeReason === undefined
      ? {}
      : { closeReason: snapshot.closeReason }),
    ...(snapshot.roundId === undefined ? {} : { roundId: snapshot.roundId }),
    ...(snapshot.step === undefined ? {} : { step: snapshot.step }),
    ...(snapshot.currentMultiplier === undefined
      ? {}
      : { currentMultiplier: snapshot.currentMultiplier }),
    context: Object.freeze({
      language: snapshot.context.language,
      device: snapshot.context.device,
      theme: Object.freeze(appearance === undefined ? {} : { appearance }),
    }),
    config: Object.freeze({
      kind: "steps",
      steps: Object.freeze(snapshot.config.steps.map(gameStep)),
    }),
  });
};
