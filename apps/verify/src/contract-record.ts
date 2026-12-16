// The contract record (V-39, D-11): check 20 of a `player-seed` round. The page
// reads the round from the registry the commitment's domain names by ONE
// `eth_call` of `getRound(bytes32)` to the configured public endpoint (V-40),
// and compares the record's evidence hash with the one it computes from the
// evidence and the engine's served record fields. The call is encoded and the
// answer decoded by hand against recorded fixtures (D-11); no library is added.
// The answer is untrusted: only an exact match passes, an answer of another
// shape is no answer, and the page never retries in a loop.

import { call, type ChainReadDeps, throwIfAborted } from "./chain-read.ts";
import {
  type CheckResult,
  compare,
  notChecked,
  settled,
} from "./check-result.ts";
import type { Comparison } from "./fairness-checks.ts";
import type { SeedFacts } from "./player-seed-facts.ts";
import {
  CONFIG_STATUSES,
  DRAW_STATUSES,
  decodeRegistryRecord,
  expectedHashes,
  getRoundCalldata,
} from "./record-codec.ts";
import { byBytes } from "./signed-hash.ts";

/** A voided config round the engine settled off chain (its record stays Ready). */
export const SETTLED_OFF_CHAIN =
  "Settled off chain: the stake was returned; the on-chain record stays open until the contract's time limit.";

/** The hours the engine's record signatures live: a record may be this late. */
export const RECORD_WINDOW_HOURS = 25;

/** The record as the page's check shows it: the note says why it is not run. */
const NOT_CHECKED = "Record not checked";

const notRun = (why: string): CheckResult =>
  notChecked(20, `${NOT_CHECKED}: ${why}`);

/**
 * Check 20 (V-39). `seedHash` is the registry's seed hash as the page derived
 * it (check 17), else the opening pair's. One `eth_call`, one read per visit:
 * no endpoint, an endpoint on another chain, or no answer is "record not
 * checked" (not a failure, qualified); no record inside the 25 hours is "record
 * not written yet" (not a failure); no record after them, or a record that
 * differs, fails.
 */
export const checkRecord = async (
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
  if (f.record === undefined) {
    return notRun("the opening record was not served or is not well formed.");
  }
  const created = f.record.hash;
  const recordHash = byBytes(
    "recordHash (keccak256 of the opening record)",
    created,
    c.recordHash,
  );
  if (!recordHash.matches) return settled(20, [recordHash]);
  const endpoint = f.config.recordEndpoint;
  const { chainId, verifyingContract } = f.pair.domain;
  if (endpoint === undefined) {
    return notRun("this page's configuration names no record endpoint.");
  }
  if (BigInt(endpoint.chainId) !== BigInt(chainId)) {
    return notRun(
      "the endpoint serves another chain than the commitment's domain.",
    );
  }
  throwIfAborted(signal);
  const data = await call(
    deps,
    endpoint.url,
    "eth_call",
    [{ to: verifyingContract, data: getRoundCalldata(c.round) }, "latest"],
    signal,
  );
  const kind = f.isBook ? "draw" : "config";
  const record =
    typeof data === "string" ? decodeRegistryRecord(data, kind) : undefined;
  if (record === undefined)
    return notRun("the endpoint gave no usable answer.");
  const names = f.isBook ? DRAW_STATUSES : CONFIG_STATUSES;
  const status = names[record.status] as string;
  if (record.status === 0) {
    const since = f.accepted?.receipt.receivedAt ?? c.startDeadline;
    const now = (deps.now ?? Date.now)() / 1000;
    return now < since + RECORD_WINDOW_HOURS * 3600
      ? notChecked(
          20,
          "Record not written yet: the round is inside the 25 hours the engine's record signatures live.",
        )
      : settled(20, [compare("record", "written", "no record was written")], {
          note: "No record was written, and the 25 hours have passed.",
        });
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
  const details = [{ label: "record status", value: status }];
  if (exact !== undefined) {
    return settled(
      20,
      [
        byBytes(`evidence hash (${status})`, exact, record.evidenceHash),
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
  // A cancelled record must be the engine's own cancel, void, or off-chain
  // settlement, and hold the hash of that cancel; a record the engine does not
  // call cancelled fails, and a hash this page cannot build is not checked.
  if (record.status === (f.isBook ? 3 : 4)) {
    if (want.canceled === undefined) {
      return {
        ...notRun(`this page could not build the hash of a ${status} record.`),
        details,
      };
    }
    const { closure, settledOffChain } = f.evidence;
    const engineCancelled =
      f.evidence.status === "canceled" ||
      closure !== undefined ||
      settledOffChain === true;
    const text = "the engine's cancelled, voided or settled-off-chain round";
    return settled(
      20,
      [
        compare(
          "record status (Canceled)",
          text,
          engineCancelled ? text : `engine status ${f.evidence.status}`,
        ),
        byBytes("evidence hash (Canceled)", want.canceled, record.evidenceHash),
        ...key,
      ],
      { details },
    );
  }
  return {
    ...notRun(
      `this page could not build the hash of a ${status} record from the evidence.`,
    ),
    details,
  };
};
