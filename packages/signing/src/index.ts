// The public API, listed by name: nothing else in `src/` is public.

export { typedDataDigest, type UintValue } from "./eip712.ts";
export { SigningError, type SigningErrorCode } from "./errors.ts";
export {
  type ActionGrammar,
  actionGrammar,
  type GrammarAction,
} from "./grammar.ts";
export { type Address, type Bytes32, type Hex, sameHex } from "./hex.ts";
export { keccak256 } from "./keccak.ts";
export {
  type KeyDelegation,
  type KeyDelegationMessage,
  type KeyDelegationTypedData,
  keyDelegationTypedData,
  noticeHash,
  type RecoveredKeyDelegation,
  recoverKeyDelegation,
  sessionIdBytes32,
} from "./key-delegation.ts";
export {
  type KeyDelegationNotice,
  type NoticeStatus,
  readKeyDelegationNotices,
} from "./key-delegation-notices.ts";
export {
  type CloseRoundAuth,
  type CreateRoundAuth,
  type Domain,
  domainSeparator,
  hashCloseRoundAuth,
  hashCreateRoundAuth,
  hashMarkReadyAuth,
  hashNewRound,
  hashPlayerAction,
  hashPlayerCancel,
  hashPlayerCashOut,
  hashRandomnessTarget,
  hashReady,
  type MarkReadyAuth,
  type NewRound,
  type PlayerMessage,
  type RandomnessTarget,
  type Ready,
} from "./messages.ts";
export { recoverAddress, type Signature } from "./signature.ts";
export {
  type PlayerStart,
  playerStartHash,
  recoverPlayerStart,
  type SignedPlayerStart,
  signPlayerStart,
  type StartIssued,
  type StartReceived,
  verifyStartIssued,
  verifyStartReceived,
} from "./signed-start.ts";
export {
  createSigner,
  type RandomSource,
  type Signer,
  type SignerOptions,
} from "./signer.ts";
export {
  createTranscript,
  type PlayerMessageKind,
  type SignedEntry,
  type Transcript,
  type TranscriptOptions,
  type TranscriptRequest,
} from "./transcript.ts";
export {
  encodeTypedData,
  type TypedDataFields,
  type TypedDataKind,
} from "./typed-data.ts";
