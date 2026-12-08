// Types and narrowing for a validated `se.snapshot/2` document (RFC-009,
// ADR-015). The generated `SnapshotV2` is flat; the validator checks the
// schema's conditional rules, so an accepted document also has one of the
// shapes below, discriminated by `status`. A version 2 document has no chain
// fields and no `createRoundAuth`: its proofs hold the engine's signed
// commitment, the opening record, and (config rounds, once the start is
// accepted) the seed hash.

import type {
  Hash32,
  OpeningRecord,
  PlayProblem,
  SnapshotRoundCommitment,
  SnapshotV2,
  StartReceiptV2,
  StartState,
} from "@intraverse/se-client-contracts";

import type {
  BeforePlay,
  InRound,
  MayCashOut,
  NoCashOutValue,
  NoPayout,
  NonRetryableProblem,
  NotClosed,
  RetryableProblem,
} from "./narrowing.ts";

type ProofsV2 = NonNullable<SnapshotV2["proofs"]>;

/** The proofs and the start state come together (the schema's rule). */
export type CommittedRound = { proofs: ProofsV2; start: StartState };
type NoCommittedRound = { proofs?: never; start?: never };

/** A start the engine accepted: a round in play or ended by play has one. */
type AcceptedStart = { start: StartState & { state: "accepted" } };

/** A finished round carries the revealed round secret. */
type Revealed = {
  proofs: ProofsV2 & {
    randomnessProof: ProofsV2["randomnessProof"] & { roundSecret: Hash32 };
  };
};

export type IdleSnapshotV2 = SnapshotV2 &
  BeforePlay &
  NotClosed &
  NoPayout &
  NoCashOutValue &
  NoCommittedRound & { status: "idle"; roundId?: never };

/**
 * No commitment until the operator confirmed the reserve, so the evidence is
 * optional.
 */
export type StartingSnapshotV2 = SnapshotV2 &
  BeforePlay &
  NotClosed &
  NoPayout &
  NoCashOutValue &
  InRound &
  (CommittedRound | NoCommittedRound) & { status: "starting" };

export type ActiveSnapshotV2 = SnapshotV2 &
  NotClosed &
  NoPayout &
  MayCashOut &
  InRound &
  CommittedRound &
  AcceptedStart & { status: "active" };

export type ResolvingSnapshotV2 = SnapshotV2 &
  NotClosed &
  NoPayout &
  NoCashOutValue &
  InRound &
  CommittedRound &
  AcceptedStart & { status: "resolving" };

export type WonSnapshotV2 = SnapshotV2 &
  NoCashOutValue &
  InRound &
  CommittedRound &
  AcceptedStart &
  Revealed & { status: "won" };

export type LostSnapshotV2 = SnapshotV2 &
  NoCashOutValue &
  InRound &
  CommittedRound &
  AcceptedStart &
  Revealed & { status: "lost" };

/** A canceled round may show a refused start (a late one). */
export type CanceledSnapshotV2 = SnapshotV2 &
  NoPayout &
  NoCashOutValue &
  InRound &
  CommittedRound & { status: "canceled" };

/** A version 2 Snapshot the validator accepted; `status` discriminates it. */
export type ValidSnapshotV2 =
  | IdleSnapshotV2
  | StartingSnapshotV2
  | ActiveSnapshotV2
  | ResolvingSnapshotV2
  | WonSnapshotV2
  | LostSnapshotV2
  | CanceledSnapshotV2;

/** `ROUND_ACTIVE` of a version 2 round carries its version 2 Snapshot. */
export type RoundActiveProblemV2 = Omit<PlayProblem, "snapshot"> & {
  code: "ROUND_ACTIVE";
  retryable: false;
  snapshot: ValidSnapshotV2;
};

/** A typed Play API error whose `ROUND_ACTIVE` Snapshot is version 2. */
export type ValidPlayProblemV2 =
  | RoundActiveProblemV2
  | RetryableProblem
  | NonRetryableProblem;

/** Narrows to a Snapshot that has the engine's commitment and a start state. */
export const hasCommitment = <S extends ValidSnapshotV2>(
  snapshot: S,
): snapshot is S & CommittedRound => snapshot.proofs !== undefined;

/** The commitment, or `undefined` before the reserve is confirmed. */
export const commitmentOf = (
  snapshot: ValidSnapshotV2,
): SnapshotRoundCommitment | undefined => snapshot.proofs?.commitment;

/** The opening record the commitment's `recordHash` covers, once committed. */
export const openingRecordOf = (
  snapshot: ValidSnapshotV2,
): OpeningRecord | undefined => snapshot.proofs?.openingRecord;

/** The config round's seed hash: present once the start was accepted. */
export const seedHashOf = (snapshot: ValidSnapshotV2): Hash32 | undefined =>
  snapshot.proofs?.fairnessProof?.seedHash;

/** Narrows to a Snapshot whose start the engine accepted. */
export const isAcceptedStart = <S extends ValidSnapshotV2>(
  snapshot: S,
): snapshot is S & AcceptedStart => snapshot.start?.state === "accepted";

/** The receipt of the start that stands (result 1), if any. */
export const acceptedReceipt = (
  start: StartState,
): StartReceiptV2 | undefined => start.receipts.find(r => r.result === 1);

/** A config game's opening record (`NewRound`). */
export const isNewRound = (
  record: OpeningRecord,
): record is Extract<OpeningRecord, { kind: "newRound" }> =>
  record.kind === "newRound";

/** A book game's opening record (`NewDrawRound`). */
export const isNewDrawRound = (
  record: OpeningRecord,
): record is Extract<OpeningRecord, { kind: "newDrawRound" }> =>
  record.kind === "newDrawRound";
