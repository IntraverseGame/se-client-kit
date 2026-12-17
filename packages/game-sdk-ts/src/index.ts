// The public entry: the `se.controller/1` protocol's types and vocabulary, and
// the game-side client. Nothing else in `src/` is public.

export type {
  AudioOutput,
  AutoplayRequest,
  ConnectOptions,
  Events,
  GameSdk,
  Grant,
  SdkGate,
} from "./client-types.ts";
export { connect } from "./connect.ts";
export { ControllerError, type ControllerErrorReason } from "./errors.ts";
export type {
  ActionMessage,
  AutoplayMessage,
  CashoutMessage,
  ControlsAckMessage,
  ControlsRequest,
  GameMessage,
  HelloMessage,
  Pick,
  RevealedMessage,
  SdkIdentity,
  SoundBlockedMessage,
  StakeMessage,
  StartMessage,
} from "./game-messages.ts";
export type { Amount, AutoplayPolicy, Money } from "./money.ts";
export type {
  GameBookDraw,
  GameBookEvent,
  GameEventData,
  GameJsonValue,
  GamePlaybackSnapshot,
  GameSnapshot,
  GameStep,
} from "./snapshot-types.ts";
export {
  CONTROLLER_SCHEMA,
  REJECT_REASONS,
  ROUND_STATUSES,
  STATUS_CODES,
  type ControllerSchema,
  type GameCapability,
  type Presentation,
  type RejectReason,
  type RoundStatus,
  type Status,
  type Toasts,
} from "./vocabulary.ts";
export type {
  AutoplayPolicyMessage,
  ControlsMessage,
  LayoutMessage,
  MoneyMessage,
  OkMessage,
  PlaySettings,
  RejectMessage,
  RoundsMessage,
  SdkAnswer,
  SettingsMessage,
  SnapshotMessage,
  SoundMessage,
  StatusMessage,
  WrapperMessage,
} from "./wrapper-messages.ts";
