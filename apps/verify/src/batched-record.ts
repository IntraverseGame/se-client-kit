// Check 20 of a round the registry does not hold and whose record is in a
// signed batch (V-47): the round's last record, its place in a batch, and the
// batch's root on chain. A pass needs the root, read from the contract the
// configuration pins; everything served only decides what is late and what is
// wrong.

import {
  checkServed,
  owedRecords,
  recordHashes,
  type ServedRecords,
} from "./batched-statements.ts";
import type { ChainReadDeps } from "./chain-read.ts";
import {
  type CheckResult,
  type Detail,
  notChecked,
  settled,
} from "./check-result.ts";
import { RECORDS } from "./messages-records.ts";
import type { SeedFacts, SeedPair } from "./player-seed-facts.ts";
import { notRun, openedAt, overdueAfter, windowEnd } from "./record-read.ts";
import { readRoot, readTerms } from "./root-read.ts";
import type { RecordKind, RecordsEvidence } from "./round-evidence-records.ts";
import type { SeedCommitmentEvidence } from "./round-evidence-seed.ts";
import { formatTime } from "./status-format.ts";

/** The longest time limit a game can have: it bounds the unsigned end time. */
export const MAX_ROUND_SECONDS = 86_400;

const NO_ANSWER = "the endpoint gave no usable answer.";

export type BatchedRecord = {
  readonly f: SeedFacts;
  readonly pair: SeedPair;
  readonly commitment: SeedCommitmentEvidence;
  readonly records: RecordsEvidence;
  readonly hashes: ReturnType<typeof recordHashes>;
  readonly served: ServedRecords;
};

/** The served half, checked: before any answer of the chain, and without one. */
export const batchedRecord = (
  f: SeedFacts,
  pair: SeedPair,
  commitment: SeedCommitmentEvidence,
  created: string,
  seedHash: string | undefined,
): BatchedRecord | undefined => {
  const records = f.evidence.playerSeed?.records;
  if (records?.form !== "batched") return undefined;
  const hashes = recordHashes(f, created, seedHash);
  return {
    f,
    pair,
    commitment,
    records,
    hashes,
    served: checkServed(f, pair, commitment.round, records, hashes),
  };
};

/** The failure of a wrong statement or proof, whatever the chain says. */
export const servedFailure = (
  b: BatchedRecord | undefined,
): CheckResult | undefined =>
  b === undefined || b.served.wrong.length === 0
    ? undefined
    : settled(20, b.served.wrong);

/** Unix seconds from which the engine has 25 hours to write this record. */
const dueFrom = (b: BatchedRecord, kind: RecordKind): number => {
  const opened = openedAt(b.f, b.commitment);
  const { endedAt } = b.records;
  return kind === "created" || kind === "ready" || endedAt === undefined
    ? opened
    : Math.min(endedAt.getTime() / 1000, opened + MAX_ROUND_SECONDS);
};

export const checkBatched = async (
  deps: ChainReadDeps,
  b: BatchedRecord,
  signal?: AbortSignal,
): Promise<CheckResult> => {
  const { f, pair, commitment, records } = b;
  const failure = servedFailure(b);
  if (failure !== undefined) return failure;
  const owed = owedRecords(f, records);
  const kind = owed.at(-1);
  if (kind === undefined) return notChecked(20, RECORDS.nothing);
  const contract = f.config.recordRootRegistry;
  if (contract === undefined) return notRun(RECORDS.noRegistry);

  const unsigned = owed.find(k => !records.statements.some(s => s.kind === k));
  const late = (pending: string): CheckResult =>
    overdueAfter(deps, dueFrom(b, unsigned ?? kind), pending);
  if (unsigned !== undefined) return late(RECORDS.notWritten);
  const proof = records.proofs.find(p => p.kind === kind);
  if (proof === undefined) return late(RECORDS.notInBatch);

  const { verifyingContract } = pair.domain;
  const root = await readRoot(
    deps,
    f,
    contract,
    verifyingContract,
    proof.head,
    signal,
  );
  if (root === undefined) return notRun(NO_ANSWER);
  if (root === "absent") return late(RECORDS.notOnChain);
  const { stored, comparisons } = root;
  if (comparisons.some(c => !c.matches)) {
    return settled(
      20,
      comparisons,
      stored.isVoid ? { note: RECORDS.isVoid } : undefined,
    );
  }

  const terms = f.isBook
    ? []
    : [await readTerms(deps, f, verifyingContract, commitment, signal)];
  const compared = terms.flatMap(c => (c === undefined ? [] : [c]));
  if (compared.length < terms.length) return notRun(NO_ANSWER);
  const details: readonly Detail[] = [
    { label: "record", value: `${kind}, in batch ${String(stored.seq)}` },
    {
      label: RECORDS.leafIndex,
      value: `${String(proof.leafIndex)} of ${String(proof.head.leafCount)}`,
    },
    {
      label: "batch on chain since",
      value: formatTime(new Date(Number(stored.postedAt) * 1000)),
    },
    ...(proof.rootTransaction === undefined
      ? []
      : [{ label: "root transaction", value: proof.rootTransaction }]),
  ];
  const all = [...b.served.of(kind), ...comparisons, ...compared];
  // A hash the page cannot build stops a pass, and never hides a failure.
  if (
    all.every(c => c.matches) &&
    records.statements.some(s => b.hashes[s.kind] === undefined)
  ) {
    return notRun(RECORDS.notBuilt);
  }
  return settled(20, all, {
    details,
    ...(Number(stored.postedAt) < windowEnd(dueFrom(b, kind))
      ? {}
      : { caveats: [RECORDS.postedLate] }),
    ...(f.evidence.settledOffChain === true && kind === "ready"
      ? { note: RECORDS.offChain }
      : {}),
  });
};
