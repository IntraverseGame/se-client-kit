// The contract record (V-39, D-11): check 20 of a `player-seed` round. The page
// reads the round from the registry the commitment's domain names by ONE
// `eth_call` of `getRound(bytes32)` to the configured public endpoint (V-40),
// and compares the record's evidence hash with the one it computes from the
// evidence and the engine's served record fields. The call is encoded and the
// answer decoded by hand against recorded fixtures (D-11); no library is added.
// The answer is untrusted: only an exact match passes, an answer of another
// shape is no answer, and the page never retries in a loop. What the registry
// holds wins: a batched record is considered only when it holds none, and is
// wrong when it holds the round (V-46).

import {
  type BatchedRecord,
  batchedRecord,
  checkBatched,
  servedFailure,
} from "./batched-record.ts";
import { type ChainReadDeps, throwIfAborted } from "./chain-read.ts";
import {
  type CheckResult,
  compare,
  notChecked,
  settled,
} from "./check-result.ts";
import type { Comparison } from "./fairness-checks.ts";
import { RECORDS } from "./messages-records.ts";
import {
  endsClosed,
  isOff,
  neverStarted,
  type SeedFacts,
} from "./player-seed-facts.ts";
import {
  CONFIG_STATUSES,
  DRAW_STATUSES,
  decodeRegistryRecord,
  expectedHashes,
  getRoundCalldata,
  unplayedClose,
} from "./record-codec.ts";
import {
  noOpeningRecord,
  notRun,
  openedAt,
  overdueAfter,
  readContract,
} from "./record-read.ts";
import { byBytes } from "./signed-hash.ts";
import { formatTime } from "./status-format.ts";

/** A voided config round the engine settled off chain (its record stays Ready). */
export const SETTLED_OFF_CHAIN =
  "Settled off chain: the stake was returned; the on-chain record stays open until the contract's time limit.";

/**
 * What the engine says of a round its registry holds as Canceled, or a round it
 * calls canceled that the registry holds as Closed; none for any other pair.
 */
const statusAgainst = (
  f: SeedFacts,
  status: string,
): Comparison | undefined => {
  const { evidence } = f;
  const name = `record status (${status})`;
  const engine = `engine status ${evidence.status}`;
  if (status === "Canceled") {
    const text = "a round the engine cancelled, voided or refused";
    return compare(name, text, isOff(f) ? text : engine);
  }
  return status === "Closed" && evidence.status === "canceled" && !endsClosed(f)
    ? compare(name, "a round the engine did not cancel", engine)
    : undefined;
};

/**
 * Check 20 (V-39). `seedHash` is the registry's seed hash as the page derived
 * it (check 17), else the served one. One `eth_call` here, one read per visit
 * (a batched record adds two, V-47): no endpoint, an endpoint on another chain,
 * or no answer is "record not checked" (not a failure, qualified); no record
 * inside the 25 hours is "record not written yet" (not a failure); no record
 * after them, a record that differs, or a commitment served without its opening
 * record, fails.
 */
const checkForm = async (
  deps: ChainReadDeps,
  f: SeedFacts,
  seedHash?: string,
  signal?: AbortSignal,
): Promise<CheckResult> => {
  // A demo round is signed by the demo key and never written to a registry.
  if (f.evidence.demo === true) {
    return notChecked(20, "Demo round, not recorded on chain");
  }
  const c = f.commitment;
  if (c === undefined || f.pair === undefined) {
    return notRun("it needs the commitment and its domain (check 12).");
  }
  if (f.record === undefined) return noOpeningRecord(20);
  const created = f.record.hash;
  const recordHash = byBytes(
    "recordHash (keccak256 of the opening record)",
    created,
    c.recordHash,
  );
  if (!recordHash.matches) return settled(20, [recordHash]);
  // Only a player cancels a round, and a book round has no cancel: the engine
  // draws it, voids it, or refuses it.
  if (
    f.isBook &&
    f.evidence.status === "canceled" &&
    f.evidence.closure === undefined
  ) {
    return settled(20, [
      compare("round status", "a drawn, voided or refused round", "canceled"),
    ]);
  }
  const batched: BatchedRecord | undefined = batchedRecord(
    f,
    f.pair,
    c,
    created,
    seedHash,
  );
  // With no answer of the chain nothing passes, and a forged record still fails.
  const unread = (why: string): CheckResult =>
    servedFailure(batched) ?? notRun(why);
  const endpoint = f.config.recordEndpoint;
  const { chainId, verifyingContract } = f.pair.domain;
  if (endpoint === undefined) {
    return unread("this page's configuration names no record endpoint.");
  }
  if (BigInt(endpoint.chainId) !== BigInt(chainId)) {
    return unread(
      "the endpoint serves another chain than the commitment's domain.",
    );
  }
  throwIfAborted(signal);
  const data = await readContract(
    deps,
    f,
    verifyingContract,
    getRoundCalldata(c.round),
    signal,
  );
  const kind = f.isBook ? "draw" : "config";
  const record =
    typeof data === "string" ? decodeRegistryRecord(data, kind) : undefined;
  if (record === undefined)
    return unread("the endpoint gave no usable answer.");
  const names = f.isBook ? DRAW_STATUSES : CONFIG_STATUSES;
  const status = names[record.status] as string;
  if (record.status === 0) {
    if (batched !== undefined) return checkBatched(deps, batched, signal);
    return neverStarted(f)
      ? notChecked(20, RECORDS.nothing)
      : overdueAfter(
          deps,
          openedAt(f, c),
          "Record not written yet: the round is inside the 25 hours the engine's record signatures live.",
        );
  }
  const details = [{ label: "record status", value: status }];
  // The engine fixes a round's form when it creates it.
  if (batched !== undefined) {
    return settled(
      20,
      [compare("record status", "None: the record is in a batch", status)],
      { details },
    );
  }
  const statusLine = statusAgainst(f, status);
  if (statusLine?.matches === false) {
    return settled(20, [statusLine], { details });
  }
  const want = expectedHashes(f, created, seedHash);
  const exact = f.isBook
    ? record.status === 1
      ? want.created
      : record.status === 2
        ? want.closed
        : undefined
    : record.status === 1
      ? want.created
      : record.status === 2
        ? want.ready
        : record.status === 3
          ? want.closed
          : undefined;
  const key: Comparison[] =
    record.actionKey === undefined
      ? []
      : [byBytes("record actionKey", c.actionKey, record.actionKey)];
  if (exact !== undefined) {
    return settled(
      20,
      [
        byBytes(`evidence hash (${status})`, exact, record.evidenceHash),
        ...(status === "Closed"
          ? unplayedClose(f, f.evidence.closeAuthorization)
          : []),
        ...key,
      ],
      {
        details,
        // Information, not a failure: no call cancels this round on chain.
        ...(f.evidence.settledOffChain === true &&
        !f.isBook &&
        record.status === 2
          ? { note: SETTLED_OFF_CHAIN }
          : {}),
      },
    );
  }
  if (statusLine !== undefined && want.canceled !== undefined) {
    return settled(
      20,
      [
        statusLine,
        byBytes("evidence hash (Canceled)", want.canceled, record.evidenceHash),
        ...key,
      ],
      { details },
    );
  }
  // A result the engine published must come with what its closed record holds.
  if (status === "Closed" && endsClosed(f)) {
    return settled(
      20,
      [byBytes("evidence hash (Closed)", undefined, record.evidenceHash)],
      { details, note: RECORDS.closedUnbuilt },
    );
  }
  return {
    ...notRun(
      `this page could not build the hash of a ${status} record from the evidence.`,
    ),
    details,
  };
};

/**
 * Check 20, with the delay the engine declared beside it (V-48): the incident
 * is the engine's claim, so it is added after the result and changes none of
 * it.
 */
export const checkRecord: typeof checkForm = async (
  deps,
  f,
  seedHash,
  signal,
) => {
  const result = await checkForm(deps, f, seedHash, signal);
  const incident = f.evidence.recordIncident;
  return incident === undefined
    ? result
    : {
        ...result,
        caveats: [
          ...(result.caveats ?? []),
          `${RECORDS.incident} (${RECORDS.incidentKind[incident.kind]}), ${RECORDS.from} ${formatTime(incident.declaredAt)} ${RECORDS.to} ${formatTime(incident.endsAt)}.`,
        ],
      };
};
