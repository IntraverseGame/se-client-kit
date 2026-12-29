// The registry record of a round (V-39, D-11): the hand-written call data of
// `getRound(bytes32)`, its answer decoded, and the hashes a record may hold for
// a round, rebuilt from the page's evidence. Pure.

import {
  configTranscriptRoot,
  domainSeparator,
  keccak256,
} from "@intraverse/se-client-signing";

import { compare, type Comparison } from "./fairness-checks.ts";
import { bytesFromHash, hashFromBytes } from "./hex.ts";
import {
  hx,
  isUnplayedExpiry,
  same,
  type SeedFacts,
} from "./player-seed-facts.ts";
import {
  type ConfigCloseEvidence,
  configCloseOf,
} from "./round-evidence-records.ts";
import type { RoundEvidence } from "./round-evidence.ts";
import { byBytes, recompute } from "./signed-hash.ts";
import { resultHashOf } from "./start-signature-check.ts";

/** `getRound(bytes32)`'s selector: both registries have it. */
export const GET_ROUND_SELECTOR = "0xdd2be61d";

const WORD = 32;

/** The call data of `getRound(round)`. */
export const getRoundCalldata = (round: string): string =>
  `${GET_ROUND_SELECTOR}${round.slice(2)}`;

/** The config registry's `Status` enum, in the contract's order. */
export const CONFIG_STATUSES = [
  "None",
  "Preparing",
  "Ready",
  "Closed",
  "Canceled",
];
/** The draw registry's `Status` enum. */
export const DRAW_STATUSES = ["None", "Created", "Closed", "Canceled"];

/** The parts of a registry record this page reads. */
export type RegistryRecord = {
  /** The status as the contract's enum number. */
  readonly status: number;
  /** The evidence hash: created, ready, closed, or canceled. */
  readonly evidenceHash: string;
  /** Config registry only: the action key the record names. */
  readonly actionKey?: string;
};

const ZERO_WORD = `0x${"00".repeat(WORD)}`;

/**
 * `getRound`'s return data: a config registry's eight static words (status, two
 * flags, actions, deadline, action key, evidence hash, transcript hash), a draw
 * registry's three (status, deadline, evidence hash). A length, a status
 * outside the enum, or a word above its field's width that no registry produces
 * is no record (`undefined`).
 */
export const decodeRegistryRecord = (
  data: string,
  kind: "config" | "draw",
): RegistryRecord | undefined => {
  const bytes = bytesFromHash(data);
  const words = kind === "config" ? 8 : 3;
  if (bytes?.length !== words * WORD) return undefined;
  const word = (i: number): `0x${string}` =>
    hashFromBytes(bytes.slice(i * WORD, (i + 1) * WORD));
  const small = (i: number, limit: bigint): bigint | undefined => {
    const value = BigInt(word(i));
    return value < limit ? value : undefined;
  };
  const statuses = kind === "config" ? CONFIG_STATUSES : DRAW_STATUSES;
  const status = small(0, BigInt(statuses.length));
  if (status === undefined) return undefined;
  if (kind === "draw") {
    const deadline = small(1, 1n << 40n);
    const evidenceHash = word(2);
    // No record has no deadline and no evidence.
    return deadline === undefined ||
      (status === 0n && (deadline !== 0n || evidenceHash !== ZERO_WORD))
      ? undefined
      : { status: Number(status), evidenceHash };
  }
  if (
    small(1, 2n) === undefined ||
    small(2, 2n) === undefined ||
    small(3, 1n << 32n) === undefined ||
    small(4, 1n << 40n) === undefined ||
    !word(5).startsWith(`0x${"00".repeat(12)}`)
  ) {
    return undefined;
  }
  return {
    status: Number(status),
    evidenceHash: word(6),
    actionKey: `0x${word(5).slice(26)}`,
  };
};

export const uintWord = (value: bigint): string =>
  value.toString(16).padStart(64, "0");

/** Keccak256 of the ABI encoding of static words, each given as hex. */
export const hashWords = (...words: readonly string[]): string =>
  hashFromBytes(
    keccak256(
      bytesFromHash(`0x${words.map(w => w.slice(2)).join("")}`) as Uint8Array,
    ),
  );

/** A config round's `closed` hash, over its `ready` hash. */
export const closedConfigHash = (
  ready: string,
  close: ConfigCloseEvidence,
): string =>
  hashWords(
    ready,
    `0x${uintWord(close.payout.value)}`,
    `0x${uintWord(close.expired ? 1n : 0n)}`,
    close.lastActionHash,
    close.resultHash,
  );

/**
 * What the close of a round that ended before its first move must say, beside
 * its hash: the page recomputes no payout for such a round.
 */
export const unplayedClose = (
  f: SeedFacts,
  close: ConfigCloseEvidence | undefined,
): readonly Comparison[] =>
  close === undefined || !isUnplayedExpiry(f)
    ? []
    : [
        compare("close, expired", "true", String(close.expired)),
        byBytes("close, last action", ZERO_WORD, close.lastActionHash),
        compare(
          "close, payout (the bet, in base units)",
          f.evidence.bet?.value.toString(),
          close.payout.value.toString(),
        ),
      ];

/** A drawn book round's result hash: the body's, else the page's own. */
export const bookResultHash = ({
  evidence,
  accepted,
  commitment,
}: SeedFacts): string | undefined => {
  const { book, payout } = evidence;
  const index = book?.drawn?.index;
  return (
    book?.resultHash ??
    (book === undefined ||
    index === undefined ||
    payout === undefined ||
    payout.value >> 128n !== 0n ||
    accepted === undefined ||
    commitment === undefined
      ? undefined
      : resultHashOf(
          commitment.round,
          book.packageHash,
          index,
          payout.value,
          accepted.start.digest,
        ))
  );
};

/** `T_1` as served, of a round whose only action is a cancel. */
const servedCancelHash = ({
  actions,
  transcriptHash,
}: RoundEvidence): string | undefined =>
  actions.length === 1 && actions[0]?.kind === "cancel"
    ? transcriptHash
    : undefined;

/**
 * `T_1` as the page hashes it, of a round whose only action is the player's
 * cancel: first in sequence, over `ready`, signed by the opening record's
 * action key.
 */
const signedCancelHash = (f: SeedFacts, ready: string): string | undefined => {
  const { pair, record, evidence } = f;
  const [cancel, ...later] = evidence.actions;
  if (
    pair === undefined ||
    record === undefined ||
    cancel?.kind !== "cancel" ||
    later.length > 0 ||
    cancel.sequence !== 1 ||
    !same(cancel.previous, ready)
  ) {
    return undefined;
  }
  const { structHash, recovered } = recompute(
    cancel,
    hx(record.roundId),
    domainSeparator(pair.domain),
  );
  return same(recovered, record.actionKey) ? structHash : undefined;
};

/**
 * The evidence hashes the round's record may hold, from the evidence: what the
 * opening record hashes to (`created`), `ready` (`keccak256(created, seedHash)`
 * with the seed hash the page derived or the opening pair carries), and the
 * closing hash, which config and draw registries build differently. `undefined`
 * for a hash this page cannot build from the body.
 */
export const expectedHashes = (
  f: SeedFacts,
  created: string,
  seedHash: string | undefined,
): {
  readonly created: string;
  readonly ready?: string;
  readonly closed?: string;
  readonly canceled?: string;
} => {
  const { evidence } = f;
  if (f.isBook) {
    const { book, payout } = evidence;
    const index = book?.drawn?.index;
    const result = bookResultHash(f);
    return {
      created,
      ...(index === undefined || payout === undefined || result === undefined
        ? {}
        : {
            closed: hashWords(
              created,
              `0x${uintWord(index)}`,
              `0x${uintWord(payout.value)}`,
              result,
            ),
          }),
    };
  }
  const ready =
    seedHash === undefined
      ? undefined
      : configTranscriptRoot(
          created as `0x${string}`,
          seedHash as `0x${string}`,
        );
  const records = evidence.playerSeed?.records;
  // A batched round has no close authorization: `records.close` is its close.
  const close =
    records?.form === "batched"
      ? configCloseOf(records)
      : evidence.closeAuthorization;
  // A registry checks a cancel's signature on chain; a batch has no such call.
  const cancel =
    ready === undefined
      ? undefined
      : records?.form === "batched"
        ? signedCancelHash(f, ready)
        : servedCancelHash(evidence);
  return {
    created,
    ...(ready === undefined ? {} : { ready }),
    ...(ready === undefined || close === undefined
      ? {}
      : { closed: closedConfigHash(ready, close) }),
    // `cancelReadyRound`'s hash is T_1, the player's cancel (the only action, so
    // the transcript's last hash); a record of any other cancel is not built.
    ...(ready === undefined || cancel === undefined
      ? {}
      : { canceled: hashWords(ready, cancel) }),
  };
};
