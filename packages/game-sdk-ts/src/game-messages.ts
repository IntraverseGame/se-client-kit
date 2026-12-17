// The messages a game sends the Wrapper under `se.controller/1` (W-38, W-104
// to W-111). Every message is exact: a plain object with exactly its fields;
// the Wrapper ignores one with a missing or an extra field.

import type {
  ControllerSchema,
  GameCapability,
  Presentation,
  RoundStatus,
  Toasts,
} from "./vocabulary.ts";
import type { SoundMessage } from "./wrapper-messages.ts";

/**
 * The SDK that speaks for the game, as its `hello` declares it: the package's
 * name (1 to 32 characters) and its semver version (at most 32 characters). The
 * Wrapper's SDK version gate reads it.
 */
export type SdkIdentity = {
  readonly name: string;
  readonly version: string;
};

/** The `hello`'s `controls` field: the HUD request. */
export type ControlsRequest = {
  readonly toasts: Toasts;
  /** Optional: a game that speaks the protocol without an SDK leaves it out. */
  readonly sdk?: SdkIdentity;
};

/** Game to Wrapper: the game's capabilities, the first message it sends. */
export type HelloMessage = {
  readonly schema: ControllerSchema;
  readonly type: "hello";
  /** A non-empty list, with no repeats. */
  readonly presentations: readonly Presentation[];
  /** All seven round statuses, with no repeats. */
  readonly statuses: readonly RoundStatus[];
  /**
   * Optional: a non-empty list, with no repeats, of capabilities from the
   * closed list, written in the order `inset`, `turbo`, `overlap`, `reveal`,
   * `controls`.
   */
  readonly capabilities?: readonly GameCapability[];
  /** Present exactly when `capabilities` holds `controls`. */
  readonly controls?: ControlsRequest;
};

/** A pick: the step (its `GameStep.index`) and the option chosen in it. */
export type Pick = {
  readonly step: number;
  readonly option: number;
};

/** Game to Wrapper: a pick request. The Wrapper checks it and signs a move. */
export type ActionMessage = {
  readonly schema: ControllerSchema;
  readonly type: "action";
  /** 1 to 64 characters from `[A-Za-z0-9_-]`, chosen by the game. */
  readonly id: string;
  readonly verb: "pick";
  readonly args: Pick;
};

/**
 * Game to Wrapper, from a game that declared `reveal`: its reveal of the round
 * `roundId` is done; without `roundId`, every result the Wrapper holds is
 * released. A granted game may add an `id`, which the Wrapper answers `ok`.
 */
export type RevealedMessage = {
  readonly schema: ControllerSchema;
  readonly type: "revealed";
  /** The round id of the result the game revealed, as its copy carried it. */
  readonly roundId?: string;
  /** Only from a granted game: the command's id. */
  readonly id?: string;
};

/** Game to Wrapper: acknowledges a granted `controls` answer. */
export type ControlsAckMessage = {
  readonly schema: ControllerSchema;
  readonly type: "controlsAck";
};

/** Game to Wrapper, granted: arms a stake, one of the ladder's `value`s. */
export type StakeMessage = {
  readonly schema: ControllerSchema;
  readonly type: "stake";
  readonly id: string;
  readonly amount: string;
};

/** Game to Wrapper, granted: starts a round at the armed stake, echoed. */
export type StartMessage = {
  readonly schema: ControllerSchema;
  readonly type: "start";
  readonly id: string;
  readonly amount: string;
};

/** Game to Wrapper, granted: cashes out the open steps round. */
export type CashoutMessage = {
  readonly schema: ControllerSchema;
  readonly type: "cashout";
  readonly id: string;
};

/**
 * Game to Wrapper, granted: opens the Wrapper's autoplay dialog prefilled with
 * these suggestions. `rounds` is one of the policy's counts; the limits are
 * amounts' `value` strings. It never names a strategy.
 */
export type AutoplayMessage = {
  readonly schema: ControllerSchema;
  readonly type: "autoplay";
  readonly id: string;
  readonly rounds: number;
  readonly lossLimit?: string;
  readonly winLimit?: string;
  readonly stopOnWin?: boolean;
};

/**
 * Game to Wrapper, with `sound` and no HUD grant: the game's audio stayed
 * blocked after the Wrapper's `sound` said `on: true` (`true`; in WebKit a
 * press in the Wrapper never unlocks a frame's audio), or plays again
 * (`false`). Never answered. The SDK sends it for the `audio` `connect` takes.
 */
export type SoundBlockedMessage = {
  readonly schema: ControllerSchema;
  readonly type: "sound";
  readonly blocked: boolean;
};

/** A message the game may send. */
export type GameMessage =
  | HelloMessage
  | ActionMessage
  | RevealedMessage
  | ControlsAckMessage
  | StakeMessage
  | StartMessage
  | CashoutMessage
  | AutoplayMessage
  | SoundMessage
  | SoundBlockedMessage;
