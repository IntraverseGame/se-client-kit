// The messages the Wrapper sends a game under `se.controller/1` (W-38, W-104,
// W-107). Every message is exact; a game honours only what it declared.

import type { AutoplayPolicy, Money } from "./money.ts";
import type { GamePlaybackSnapshot, GameSnapshot } from "./snapshot-types.ts";
import type {
  ControllerSchema,
  RejectReason,
  Status,
  Toasts,
} from "./vocabulary.ts";

/** The player's play settings: turbo on or off, a hint for animations only. */
export type PlaySettings = {
  readonly turbo: boolean;
};

/** Wrapper to game: a Snapshot that passed the Wrapper's checks, as its copy. */
export type SnapshotMessage = {
  readonly schema: ControllerSchema;
  readonly type: "snapshot";
  readonly snapshot: GameSnapshot | GamePlaybackSnapshot;
};

/** Wrapper to game: a command that was not accepted, with a closed reason. */
export type RejectMessage = {
  readonly schema: ControllerSchema;
  readonly type: "reject";
  readonly id: string;
  readonly reason: RejectReason;
};

/**
 * Wrapper to game, with `inset`: the band the Wrapper's bar covers from the
 * frame's bottom, in whole CSS pixels (0 while the HUD grant is in effect).
 */
export type LayoutMessage = {
  readonly schema: ControllerSchema;
  readonly type: "layout";
  readonly insetBottom: number;
};

/**
 * Both ways, with `sound` and no HUD grant (RFC-012, ADR-020). Wrapper to game:
 * whether the game may sound now (the player's Sound switch, the page visible,
 * and no Wrapper cover over the frame); the game sounds only while the last one
 * said `on: true`. Game to Wrapper: the player pressed the game's own sound
 * button and asks to set the switch to `on`; the Wrapper answers with a
 * `sound`, or ignores a request it refuses.
 */
export type SoundMessage = {
  readonly schema: ControllerSchema;
  readonly type: "sound";
  readonly on: boolean;
};

/** Wrapper to game, with `turbo` and no HUD grant: the player's turbo switch. */
export type SettingsMessage = {
  readonly schema: ControllerSchema;
  readonly type: "settings";
  readonly turbo: boolean;
};

/** Wrapper to game, with `overlap`: the most rounds the page keeps in flight. */
export type RoundsMessage = {
  readonly schema: ControllerSchema;
  readonly type: "rounds";
  readonly depth: number;
};

/**
 * The SDK version gate's answer, as the `controls` message carries it:
 * `requiredFrom` (a UTC date, `YYYY-MM-DD`) exactly with `"deprecated"`;
 * `advisory`, never with `"ok"`, a GitHub advisory id or a path under
 * `/docs/game-sdk/`.
 */
export type SdkAnswer = {
  readonly status: "ok" | "deprecated" | "blocked";
  readonly requiredFrom?: string;
  readonly advisory?: string;
};

/**
 * Wrapper to game: the answer to a `hello` that declared `controls`, before any
 * other message, and only once: a grant is withdrawn by reloading the frame. A
 * granted answer takes effect only once the game sends `controlsAck`.
 */
export type ControlsMessage =
  | {
      readonly schema: ControllerSchema;
      readonly type: "controls";
      readonly granted: true;
      readonly toasts: Toasts;
      readonly mode: "real" | "demo";
      /** The session's currency, the Snapshot schema's `Unit`. */
      readonly unit: string;
      /** An integer from 0 to 77. */
      readonly decimals: number;
      readonly sdk: SdkAnswer;
    }
  | {
      readonly schema: ControllerSchema;
      readonly type: "controls";
      readonly granted: false;
      readonly sdk: SdkAnswer;
    };

/** Wrapper to granted game: the money it may show, on every change. */
export type MoneyMessage = {
  readonly schema: ControllerSchema;
  readonly type: "money";
} & Money;

/** Wrapper to granted game: the session's autoplay counts. */
export type AutoplayPolicyMessage = {
  readonly schema: ControllerSchema;
  readonly type: "autoplayPolicy";
} & AutoplayPolicy;

/** Wrapper to granted game with `toasts: "game"`: a status to draw. */
export type StatusMessage = {
  readonly schema: ControllerSchema;
  readonly type: "status";
  readonly status: Status;
};

/** Wrapper to granted game: the command with this `id` was accepted. */
export type OkMessage = {
  readonly schema: ControllerSchema;
  readonly type: "ok";
  readonly id: string;
};

/** A message the Wrapper sends to the game. */
export type WrapperMessage =
  | SnapshotMessage
  | RejectMessage
  | LayoutMessage
  | SettingsMessage
  | SoundMessage
  | RoundsMessage
  | ControlsMessage
  | MoneyMessage
  | AutoplayPolicyMessage
  | StatusMessage
  | OkMessage;
