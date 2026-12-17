// The public API, listed by name: nothing else in `src/` is public. The session
// configuration's validation is public because the Wrapper applies it before
// it starts. The game bridge and the `se.controller/1` message types are
// public because the Wrapper mounts the game iframe and owns the window it
// talks through; the bridge holds no secret and no signing capability, and gets
// the pick use case injected. The operator channel and the `se.operator/1`
// message types are public for the same reason: the Wrapper routes the parent
// window's messages to it and awaits its handshake before it opens the
// session; it holds no secret and posts only `welcome` and `resize`. The
// Snapshot reader is public because the Wrapper UI renders only Snapshots and
// typed errors the shell validated (W-28, W-42); it returns data, never a key,
// a token, or a signing capability.
//
// The session (`openPlaySession`) is the UI's way to play: it opens the
// session from the launch code, holds the play token and the key, and gives
// use cases (read, start, cash-out, mounting the game with the session's pick
// use case) and read-only state. Key custody, the signer lock, the transcript
// state, the round flows, and the pick use case stay internal:
// the UI gets use cases, never a signing capability, and no public type
// carries the round flows' test-only typedData encoder.
//
// A game built on the game SDK may draw the HUD (RFC-013): the bridge answers
// its `controls` request, gates its SDK version (`PROTOCOL_FLOORS` and the
// operator's policy), and checks every command it sends against the Wrapper's
// `HudOptions`: read-only state, the use cases, and the activation port
// (`createDomActivation` in a browser), which checks the player's press and
// consumes it. The protocol's types come from the SDK's package and are
// inlined in this package's declarations; nothing of it is imported at run
// time (decision 93).

export {
  validateSessionConfig,
  type SessionConfig,
  type SessionConfigIssue,
  type SessionConfigIssueCode,
  type SessionConfigResult,
  type Environment,
} from "./session-config.ts";
export {
  AUTOPLAY_MAX_COUNT,
  AUTOPLAY_MAX_INTERVAL_MS,
  type AutoplayBegin,
  type AutoplayOption,
  type AutoplayOutsideStop,
  type AutoplayRefusal,
  type AutoplayRequest,
  type AutoplayState,
  type AutoplayStop,
  type AutoplayStrategy,
} from "./autoplay-types.ts";
export {
  autoplayPolicyOf,
  type AutoplayPolicy,
  type AutoplayPolicySource,
} from "./autoplay-policy.ts";
export {
  createControllerBridge,
  type ControllerBridge,
  type ControllerBridgeOptions,
  type ControllerBridgeResult,
  type ControllerBridgeState,
  type ControllerMountRefusal,
  type PickOutcome,
  type PickUseCase,
  type RevealMountOptions,
} from "./controller-bridge.ts";
export type {
  GameFrame,
  GameMessageEvent,
  ListenForMessages,
} from "./controller-frame.ts";
export type {
  ActivationPort,
  HudAutoplayRequest,
  HudOptions,
  HudState,
  WithdrawalReason,
} from "./controller-hud-types.ts";
export { CONTROLS_ACK_DEADLINE_MS } from "./controller-hud.ts";
export { CANCEL_HOLD_MS, KEEP_PLAYING_STARTS } from "./controller-start.ts";
export {
  CONTROLLER_SCHEMA,
  ROUND_STATUSES,
  type ActionMessage,
  type Amount,
  type GameAutoplayPolicy,
  type GameBookDraw,
  type GameCapability,
  type GameBookEvent,
  type GameEventData,
  type GameJsonValue,
  type GameMessage,
  type GamePlaybackSnapshot,
  type GameSnapshot,
  type GameStep,
  type HelloMessage,
  type LayoutMessage,
  type Money,
  type Pick,
  type Presentation,
  type RejectMessage,
  type RejectReason,
  type RevealedMessage,
  type RoundStatus,
  type RoundsMessage,
  type SdkAnswer,
  type SettingsMessage,
  type SnapshotMessage,
  type SoundMessage,
  type Status,
  type Toasts,
  type WrapperMessage,
} from "./controller-protocol.ts";
export {
  createDomActivation,
  type ActivationEvent,
  type ActivationWindow,
  type DomActivationOptions,
} from "./dom-activation.ts";
export {
  PROTOCOL_FLOORS,
  type GameSdkEntry,
  type GameSdkPolicy,
  type GameSdkRange,
  type SdkGateOptions,
} from "./sdk-gate.ts";
export { DEFAULT_PLAY_SETTINGS, type PlaySettings } from "./play-settings.ts";
export { REVEAL_HOLD_CAP_MS } from "./reveal-hold.ts";
export { ShellError, type ShellErrorCode } from "./errors.ts";
export type { DelegationNotice } from "./delegation-notice.ts";
export {
  DELEGATION_CLOSED_POLL_MS,
  DELEGATION_READY_TIMEOUT_MS,
  DELEGATION_SCHEMA,
  type DelegationFailed,
  type DelegationReady,
  type DelegationRequest,
  type DelegationResult,
} from "./delegation-protocol.ts";
export type {
  DelegationBegin,
  DelegationEvent,
  DelegationFailureReason,
  DelegationOffer,
  DelegationRefusalCode,
  DelegationState,
  DelegationWindow,
} from "./delegation-types.ts";
export {
  createOperatorChannel,
  HANDSHAKE_TIMEOUT_MS,
  type HandshakeOutcome,
  type HandshakeRefusal,
  type OperatorChannel,
  type OperatorChannelState,
  type OperatorCheck,
  type OperatorMessageEvent,
  type OperatorWindow,
} from "./operator-channel.ts";
export {
  MAX_RESIZE_HEIGHT,
  OPERATOR_SCHEMA,
  OPERATOR_SCHEMA_V2,
  type OperatorBoundMessage,
  type OperatorHello,
  type ResizeMessage,
  ROUND_FAILED,
  type RoundFailedMessage,
  type WelcomeMessage,
} from "./operator-protocol.ts";
export {
  discardLaunchCode,
  MAX_LAUNCH_CODE_LENGTH,
  takeLaunchCode,
  type LaunchHistory,
  type LaunchLocation,
} from "./launch-code.ts";
export { openPlaySession } from "./play-session.ts";
export type { PlaySessionOptions, SessionParts } from "./session-options.ts";
export type { GameMount, GameMountOptions } from "./game-mount-types.ts";
export type {
  ChangeSource,
  PlaySession,
  SessionRead,
} from "./session-types.ts";
export type { SessionOpening } from "./session-opening.ts";
export type { RoundResult, RoundState } from "./session-round.ts";
export { OVERLAP_MAX_DEPTH } from "./session-overlap.ts";
export type { ModeCost } from "./start-inputs.ts";
export type { Bet } from "./round-types.ts";
export {
  createEvidenceStore,
  createMemoryStorage,
  EVIDENCE_INDEX_KEY,
  EVIDENCE_KEY_PREFIX,
  evidenceOf,
  MAX_EVIDENCE_BYTES,
  MAX_EVIDENCE_ROUNDS,
  RESERVED_ROUND_BYTES,
  type EvidenceId,
  type EvidencePatch,
  type EvidenceStorage,
  type EvidenceStore,
  type EvidenceStoreOptions,
  type StoredEvidence,
} from "./evidence-store.ts";
export { evidenceFragmentOf } from "./evidence-fragment.ts";
export {
  type KeptStartsAtOptions,
  type KeptStartsOptions,
  resendKeptStarts,
  resendKeptStartsAt,
} from "./kept-starts.ts";
export type { CommitmentFailure, GameKind } from "./seeded-checks.ts";
export type { RevealFailure } from "./seeded-receipt.ts";
export type { AgreementFailure } from "./seeded-result.ts";
export type { StartProblem } from "./seeded-delivery.ts";
export type {
  RoundFailedEvent,
  SeededFailure,
  SeededRefusal,
  SeededStage,
  SeededState,
} from "./seeded-types.ts";
export type {
  Clock,
  FetchLike,
  RefreshConfig,
  TimerHandle,
} from "@intraverse/se-client-play-client";
export { isRoundOver, type RoundEnd } from "./snapshot-reading.ts";
export {
  createLogger,
  type LogFields,
  type LogLevel,
  type LogRecord,
  type LogSink,
  type Logger,
} from "./logger.ts";
export { REDACTED, type LaunchCode } from "./redaction.ts";
export {
  createSnapshotReader,
  type FreeBetGrant,
  type SnapshotRead,
  type SnapshotReader,
  type SnapshotReaderOptions,
  type ValidPlayProblemV2,
  type ValidSnapshotV2,
} from "./snapshot-read.ts";
