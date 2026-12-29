// The served half of a batched record (V-47, items 1 to 4): the hash each
// statement must hold, its signature, its path, and its batch head, all against
// the page's own hashes and the configuration's signers. Nothing here reads the
// chain, so nothing here can pass a round. Pure.

import {
  type BatchHead,
  type Domain,
  recoverBatchHead,
  recoverRecordStatement,
} from "@intraverse/se-client-signing";

import { compare } from "./check-result.ts";
import type { Comparison } from "./fairness-checks.ts";
import {
  endsClosed,
  hx,
  isOff,
  neverStarted,
  type SeedFacts,
  type SeedPair,
  signerSet,
} from "./player-seed-facts.ts";
import {
  bookResultHash,
  expectedHashes,
  unplayedClose,
} from "./record-codec.ts";
import { RECORD_VERSION, recordLeaf, rootOfPath } from "./record-leaf.ts";
import {
  type BatchHeadEvidence,
  configCloseOf,
  RECORD_KINDS,
  type RecordKind,
  type RecordProofEvidence,
  type RecordsEvidence,
  type RecordStatementEvidence,
} from "./round-evidence-records.ts";
import { byBytes } from "./signed-hash.ts";

/** The hash each kind of record must hold; none for one the page cannot build. */
export type RecordHashes = Readonly<Partial<Record<RecordKind, string>>>;

const serves = (records: RecordsEvidence, kind: RecordKind): boolean =>
  records.statements.some(s => s.kind === kind);

export const recordHashes = (
  f: SeedFacts,
  created: string,
  seedHash: string | undefined,
): RecordHashes => {
  const hashes = expectedHashes(f, created, seedHash);
  return f.isBook ? { ...hashes, canceled: created } : hashes;
};

/**
 * Whether a voided or refused round may have no record: only staff can void a
 * config round after its accepted start. A book round's commitment owes them.
 */
const mayHaveNone = (f: SeedFacts): boolean =>
  neverStarted(f) || (f.evidence.voidedByStaff === true && !f.isBook);

/** The records the round's state calls for, in order; none for one with none. */
export const owedRecords = (
  f: SeedFacts,
  records: RecordsEvidence,
): readonly RecordKind[] => {
  const { status, settledOffChain } = f.evidence;
  const opening: readonly RecordKind[] = f.isBook
    ? ["created"]
    : ["created", "ready"];
  if (endsClosed(f)) return [...opening, "closed"];
  if (isOff(f)) {
    if (settledOffChain === true) return opening;
    return records.statements.length === 0 && mayHaveNone(f)
      ? []
      : [...opening, "canceled"];
  }
  const started = status === "active" || status === "resolving";
  return started || serves(records, "ready") ? opening : ["created"];
};

const recovered = (recover: () => string): string | undefined => {
  try {
    return recover().toLowerCase();
  } catch {
    // A signature or a value `signing` refuses is no signer's.
    return undefined;
  }
};

export const signedBy = (
  name: string,
  signers: readonly string[],
  recover: () => string,
): Comparison => {
  const address = recovered(recover);
  return byBytes(name, signers.find(s => s === address) ?? signers[0], address);
};

export const statementSigner = (
  domain: Domain,
  round: string,
  s: RecordStatementEvidence,
): string =>
  recoverRecordStatement(
    domain,
    {
      version: RECORD_VERSION,
      kind: RECORD_KINDS[s.kind],
      roundId: hx(round),
      evidence: hx(s.evidence),
    },
    s.signature,
  );

const headMessage = (head: BatchHeadEvidence): BatchHead => ({
  seq: BigInt(head.seq),
  root: hx(head.root),
  leafCount: head.leafCount,
  prevHead: hx(head.prevHead),
  closedAt: BigInt(head.closedAt),
});

/** A book round's served close against the round's own payout and result. */
const bookClose = (
  f: SeedFacts,
  { close }: RecordsEvidence,
): readonly Comparison[] => {
  const result = bookResultHash(f);
  return close === undefined
    ? []
    : [
        compare(
          "records.close, payout",
          f.evidence.payout?.formatted,
          close.payout.formatted,
        ),
        ...(result === undefined
          ? []
          : [byBytes("records.close, resultHash", result, close.resultHash)]),
      ];
};

/** Why the round cannot have a statement of this kind, if it cannot. */
const contradiction = (
  f: SeedFacts,
  records: RecordsEvidence,
  kind: RecordKind,
  hash: string | undefined,
): readonly Comparison[] => {
  const { status, closure } = f.evidence;
  const wrong =
    (kind === "ready" && f.isBook) ||
    (kind === "closed" && !endsClosed(f)) ||
    (kind === "canceled" && !isOff(f));
  if (wrong) {
    return [
      compare(
        "record kind",
        `none of kind ${kind} for a ${closure ?? status} ${f.isBook ? "book " : ""}round`,
        kind,
      ),
    ];
  }
  if (f.isBook) return kind === "closed" ? bookClose(f, records) : [];
  if (kind === "ready" && hash === undefined) {
    return [compare("records.seedHash", "present")];
  }
  if (kind !== "closed") return [];
  const close = configCloseOf(records);
  return close === undefined
    ? [compare("records.close", "present")]
    : unplayedClose(f, close);
};

/** `settledOffChain` where the round's records cannot end at `ready`. */
const wrongSettlement = (
  f: SeedFacts,
  records: RecordsEvidence,
): readonly Comparison[] => {
  const { settledOffChain, voidedByStaff } = f.evidence;
  return settledOffChain !== true ||
    (voidedByStaff === true && !f.isBook && !serves(records, "canceled"))
    ? []
    : [
        compare(
          "settledOffChain",
          "only for a config round voided by staff, with no canceled statement",
          "true",
        ),
      ];
};

const checkProof = (
  domain: Domain,
  signers: readonly string[],
  round: string,
  proof: RecordProofEvidence,
  statement: RecordStatementEvidence | undefined,
): readonly Comparison[] => {
  const { kind, log, head, leafIndex, path } = proof;
  const { leafCount } = head;
  const depth = Math.ceil(Math.log2(leafCount));
  const leaf =
    statement && recordLeaf(RECORD_KINDS[kind], round, statement.evidence);
  return [
    compare(
      `${kind} proof, log`,
      `${String(domain.chainId)}:${domain.verifyingContract}`,
      `${String(log.chainId)}:${log.verifyingContract}`,
    ),
    compare(`${kind} proof, seq`, String(head.seq), String(proof.seq)),
    byBytes(`${kind} proof, root`, head.root, proof.root),
    ...(leafIndex < leafCount
      ? []
      : [
          compare(
            `${kind} proof, leafIndex`,
            `below ${String(leafCount)}`,
            String(leafIndex),
          ),
        ]),
    ...(path.length <= depth
      ? []
      : [
          compare(
            `${kind} proof, path length`,
            `at most ${String(depth)}`,
            String(path.length),
          ),
        ]),
    byBytes(`${kind} proof, path`, leaf && rootOfPath(leaf, path), proof.root),
    signedBy(`${kind} batch head signature`, signers, () =>
      recoverBatchHead(domain, headMessage(head), head.signature),
    ),
  ];
};

export type ServedRecords = {
  readonly wrong: readonly Comparison[];
  /** What the page compared for one kind, to show when the check passes. */
  readonly of: (kind: RecordKind) => readonly Comparison[];
};

/**
 * Checks every served statement and proof, the ones the check does not need
 * too.
 */
export const checkServed = (
  f: SeedFacts,
  pair: SeedPair,
  round: string,
  records: RecordsEvidence,
  hashes: RecordHashes,
): ServedRecords => {
  const signers = signerSet(f, pair);
  const { domain } = pair;
  const { statements, proofs } = records;
  const repeated = [statements, proofs].flatMap(list =>
    new Set(list.map(({ kind }) => kind)).size === list.length
      ? []
      : [compare("records", "one of each kind", "a kind given twice")],
  );
  const done = [
    ...statements.map(s => {
      const hash = hashes[s.kind];
      return {
        kind: s.kind,
        comparisons: [
          ...contradiction(f, records, s.kind, hash),
          ...(hash === undefined
            ? []
            : [byBytes(`${s.kind} evidence hash`, hash, s.evidence)]),
          signedBy(`${s.kind} statement signature`, signers, () =>
            statementSigner(domain, round, s),
          ),
        ],
      };
    }),
    ...proofs.map(proof => ({
      kind: proof.kind,
      comparisons: checkProof(
        domain,
        signers,
        round,
        proof,
        statements.find(s => s.kind === proof.kind),
      ),
    })),
  ];
  return {
    wrong: [
      ...repeated,
      ...wrongSettlement(f, records),
      ...done.flatMap(d => d.comparisons),
    ].filter(c => !c.matches),
    of: kind => done.filter(d => d.kind === kind).flatMap(d => d.comparisons),
  };
};
