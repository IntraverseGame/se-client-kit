// The controller protocol `se.controller/1` (W-38): the closed message set
// between the Wrapper and the game (the game SDK's types), and the allow-list
// that builds the game's copy of a Snapshot. The copy is built field by field
// from the allow-list, never by removing fields, so a field the schema adds
// later never reaches the game until this list names it. The parser of what
// the game sends is in `game-message.ts`.

import type {
  ActionMessage,
  Amount,
  AutoplayMessage,
  AutoplayPolicy as GameAutoplayPolicy,
  AutoplayPolicyMessage,
  CashoutMessage,
  ControlsAckMessage,
  ControlsMessage,
  ControlsRequest,
  GameBookDraw,
  GameBookEvent,
  GameEventData,
  GameJsonValue,
  GameMessage,
  GamePlaybackSnapshot,
  GameSnapshot,
  GameStep,
  HelloMessage,
  LayoutMessage,
  Money,
  MoneyMessage,
  OkMessage,
  Pick,
  RejectMessage,
  RejectReason,
  RevealedMessage,
  RoundsMessage,
  SdkAnswer,
  SdkIdentity,
  SettingsMessage,
  SnapshotMessage,
  SoundMessage,
  StakeMessage,
  StartMessage,
  Status,
  StatusMessage,
  Toasts,
  WrapperMessage,
} from "@intraverse/se-client-game-sdk-ts";
import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import {
  CAPABILITIES,
  CONTROLLER_SCHEMA,
  type GameCapability,
  PRESENTATIONS,
  type Presentation,
  ROUND_STATUSES,
  type RoundStatus,
  STATUSES,
} from "./controller-vocabulary.ts";

export {
  CAPABILITIES,
  CONTROLLER_SCHEMA,
  type GameCapability,
  PRESENTATIONS,
  type Presentation,
  ROUND_STATUSES,
  type RoundStatus,
  STATUSES,
};

// The message types are the game SDK's (RFC-013 decision 24), imported as
// types only: the declaration build inlines them (RFC-013 decision 93).
export type {
  ActionMessage,
  Amount,
  AutoplayMessage,
  AutoplayPolicyMessage,
  CashoutMessage,
  ControlsAckMessage,
  ControlsMessage,
  ControlsRequest,
  GameAutoplayPolicy,
  GameBookDraw,
  GameBookEvent,
  GameEventData,
  GameJsonValue,
  GameMessage,
  GamePlaybackSnapshot,
  GameSnapshot,
  GameStep,
  HelloMessage,
  LayoutMessage,
  Money,
  MoneyMessage,
  OkMessage,
  Pick,
  RejectMessage,
  RejectReason,
  RevealedMessage,
  RoundsMessage,
  SdkAnswer,
  SdkIdentity,
  SettingsMessage,
  SnapshotMessage,
  SoundMessage,
  StakeMessage,
  StartMessage,
  Status,
  StatusMessage,
  Toasts,
  WrapperMessage,
};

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
