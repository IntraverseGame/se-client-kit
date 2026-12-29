// Test-only. The `player-seed` fixture rounds recorded in a batch (V-46), read
// as the page reads a body, and check 20 run over them.

import type { CheckResult } from "../check-result.ts";
import { checkRecord } from "../contract-record.ts";
import type { VerifyConfig } from "../environment-config.ts";
import { factsOf, type SeedFacts } from "../player-seed-facts.ts";
import type { RoundEvidence } from "../round-evidence.ts";
import {
  chain,
  keccakWords,
  NO_CONFIG_ROUND,
  recordsOf,
  type RecordsInput,
  ROOT_REGISTRY,
} from "./batched-records.ts";
import { SEED_ROUND_ID, seedCase } from "./player-seed-case.ts";
import { seedConfig } from "./player-seed-config.ts";
import {
  seededBookEvidence,
  seededConfigEvidence,
} from "./player-seed-round.ts";
import { clock, inside, type Rpc, word } from "./record-rpc.ts";

type Json = Record<string, unknown>;
type Hex = `0x${string}`;

export const TERMS_HASH = String(seedCase("config").commitment["termsHash"]);
export const RESULT_HASH: Hex = `0x${"4e".repeat(32)}`;
export const ZERO: Hex = `0x${"00".repeat(32)}`;
export const CLOSE: Json = {
  payout: { amount: "0", currency: "USD", decimals: 6 },
  expired: false,
  resultHash: RESULT_HASH,
  lastActionHash: ZERO,
};

const must = <T>(value: T | undefined): T => {
  if (value === undefined) throw new TypeError("a fixture value is missing");
  return value;
};
const hex = (value: string): Hex => `0x${value.slice(2)}`;

export type Hashes = {
  readonly round: Hex;
  readonly created: Hex;
  readonly ready: Hex;
  readonly closed: Hex;
  readonly seedHash: Hex;
};

/** What each record of the config round must hold, built by hand. */
export const configHashes = (): Hashes => {
  const evidence = seededConfigEvidence();
  const facts = factsOf(seedConfig(), evidence, SEED_ROUND_ID);
  const created = hex(must(facts.record).hash);
  const seedHash = hex(must(evidence.fairnessProof).seedHash);
  const ready = keccakWords(created, seedHash);
  return {
    round: hex(must(facts.commitment).round),
    created,
    ready,
    closed: keccakWords(ready, word(0), word(0), ZERO, RESULT_HASH),
    seedHash,
  };
};

/** What each record of the book round must hold, built by hand. */
export const bookHashes = async (): Promise<Omit<Hashes, "ready">> => {
  const evidence = await seededBookEvidence();
  const facts = factsOf(seedConfig(), evidence, SEED_ROUND_ID);
  const created = hex(must(facts.record).hash);
  return {
    round: hex(must(facts.commitment).round),
    created,
    closed: keccakWords(
      created,
      word(must(evidence.book?.drawn).index),
      word(must(evidence.payout).value),
      must(evidence.book?.resultHash),
    ),
    seedHash: ZERO,
  };
};

const withRecords =
  (records: unknown, mutate?: (body: Json) => void) =>
  (body: Json): void => {
    const seed = body["playerSeed"];
    if (typeof seed === "object" && seed !== null) {
      Object.assign(seed, { records });
    }
    mutate?.(body);
  };

/** A body mutation: the round's status, with more top-level fields. */
export const setStatus =
  (status: string, more: Record<string, unknown> = {}) =>
  (body: Record<string, unknown>): void => {
    Object.assign(body, { status, ...more });
  };

/** The same, of a round whose start the engine never accepted. */
export const setUnstarted =
  (more: Record<string, unknown>) =>
  (body: Record<string, unknown>): void => {
    setStatus("idle", more)(body);
    Object.assign(body["playerSeed"] as object, { starts: [] });
  };

/** The records a won or lost config round is served with. */
export const configRecords = (
  input: Partial<RecordsInput> = {},
): ReturnType<typeof recordsOf> => {
  const { round, created, ready, closed } = configHashes();
  return recordsOf({
    domain: seedCase("config").domain,
    round,
    hashes: { created, ready, closed },
    ...input,
    extra: { close: CLOSE, ...input.extra },
  });
};

export const bookRecords = async (
  input: Partial<RecordsInput> = {},
): Promise<ReturnType<typeof recordsOf>> => {
  const { round, created, closed } = await bookHashes();
  const { payout, book } = await seededBookEvidence();
  return recordsOf({
    domain: seedCase("book").domain,
    round,
    hashes: { created, closed },
    ...input,
    extra: {
      close: {
        payout: {
          amount: String(must(payout).value),
          currency: "USD",
          decimals: 6,
        },
        resultHash: must(book?.resultHash),
      },
      ...input.extra,
    },
  });
};

export const batchedConfigRound = (
  records: unknown = configRecords(),
  mutate?: (body: Json) => void,
): RoundEvidence => seededConfigEvidence(withRecords(records, mutate));

export const batchedBookRound = async (
  records?: unknown,
  mutate?: (body: Json) => void,
): Promise<RoundEvidence> =>
  seededBookEvidence(withRecords(records ?? (await bookRecords()), mutate));

export const batchedConfig = (
  overrides: Readonly<Record<string, unknown>> = {},
): VerifyConfig =>
  seedConfig({ recordRootRegistry: ROOT_REGISTRY, ...overrides });

/** The endpoint of a config round whose root is on chain. */
export const configChain = (
  answers: Parameters<typeof chain>[0] = {},
): ReturnType<typeof chain> =>
  chain({ getRound: NO_CONFIG_ROUND, gameTerms: TERMS_HASH, ...answers });

export const factsFor = (
  evidence: RoundEvidence,
  config: VerifyConfig = batchedConfig(),
): SeedFacts => factsOf(config, evidence, SEED_ROUND_ID);

export const check20 = (
  evidence: RoundEvidence,
  net: Rpc = configChain(),
  options: { readonly now?: number; readonly config?: VerifyConfig } = {},
): Promise<CheckResult> =>
  checkRecord(
    { fetch: net.fetch, clock, now: () => options.now ?? inside },
    factsFor(evidence, options.config),
    evidence.fairnessProof?.seedHash,
  );

/** The names of the comparisons that failed. */
export const failed = (result: CheckResult): readonly string[] =>
  result.comparisons.filter(c => !c.matches).map(c => c.name);
