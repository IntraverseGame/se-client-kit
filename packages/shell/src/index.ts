// The public API, listed by name: nothing else in `src/` is public. The chain
// configuration's validation is public because the Wrapper applies W-26a's
// boot rule before it starts; the RPC call and transport types are public
// because the Wrapper supplies the transport (it owns `fetch` and the Content
// Security Policy). The game bridge and the `se.controller/1` message types are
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
// state, the tip check, the round flows, and the pick use case stay internal:
// the UI gets use cases, never a signing capability, and no public type
// carries the round flows' test-only typedData encoder.

export {
  DEFAULT_MIN_RPC_QUORUM,
  validateChainConfig,
  type ChainConfig,
  type ChainConfigIssue,
  type ChainConfigIssueCode,
  type ChainConfigResult,
  type Environment,
} from "./chain-config.ts";
export {
  AUTOPLAY_MAX_COUNT,
  AUTOPLAY_MAX_INTERVAL_MS,
  type AutoplayBegin,
  type AutoplayOutsideStop,
  type AutoplayRefusal,
  type AutoplayRequest,
  type AutoplayState,
  type AutoplayStop,
} from "./autoplay-types.ts";
export type { CancelState } from "./cancel-state.ts";
export type { RpcEndpoint } from "./config-fields.ts";
export type { SourceConfig } from "./source-config.ts";
export {
  createControllerBridge,
  type ControllerBridge,
  type ControllerBridgeOptions,
  type ControllerBridgeResult,
  type ControllerBridgeState,
  type ControllerMountRefusal,
  type GameFrame,
  type GameMessageEvent,
  type ListenForMessages,
  type PickOutcome,
  type PickUseCase,
} from "./controller-bridge.ts";
export {
  CONTROLLER_SCHEMA,
  ROUND_STATUSES,
  type ActionMessage,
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
  type Pick,
  type Presentation,
  type RejectMessage,
  type RejectReason,
  type RoundStatus,
  type SnapshotMessage,
  type WrapperMessage,
} from "./controller-protocol.ts";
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
  DelegationFailure,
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
export type { BindMode, FailReason } from "./chain-decision.ts";
export {
  discardLaunchCode,
  MAX_LAUNCH_CODE_LENGTH,
  takeLaunchCode,
  type LaunchHistory,
  type LaunchLocation,
} from "./launch-code.ts";
export { openPlaySession } from "./play-session.ts";
export type { PlaySessionOptions, SessionParts } from "./session-options.ts";
export type {
  ChangeSource,
  GameMount,
  GameMountOptions,
  PlaySession,
  SessionRead,
} from "./session-types.ts";
export type { SessionOpening } from "./session-opening.ts";
export type {
  RoundFailure,
  RoundState,
  RoundTipFailure,
} from "./session-round.ts";
export type {
  SignedStartState,
  StartFailure,
  StartReceipt,
  StartRefusal,
  VerifiedIssuance,
} from "./start-checks.ts";
export type { ClientSeed, ModeCost } from "./start-inputs.ts";
export type { Bet } from "./round-start.ts";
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
export type { StartProblem } from "./seeded-delivery.ts";
export type {
  RoundFailedEvent,
  SeededFailure,
  SeededRefusal,
  SeededStage,
  SeededState,
} from "./seeded-types.ts";
export type { AnySnapshot } from "./session-snapshot.ts";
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
export type {
  BlockTag,
  GetBlockOptions,
  RpcCall,
  RpcTransport,
} from "./rpc-transport.ts";
export {
  createSnapshotReader,
  type FreeBetGrant,
  type SnapshotRead,
  type SnapshotReader,
  type SnapshotReaderOptions,
  type ValidPlayProblem,
  type ValidPlayProblemV2,
  type ValidSnapshot,
} from "./snapshot-read.ts";
