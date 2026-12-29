// Test-only. A batched round's records (V-46), signed here by the engine's test
// key over hashes built by hand, and an endpoint that answers each contract
// call by what it asks.

import {
  type Domain,
  domainSeparator,
  hashBatchHead,
  hashRecordStatement,
  keccak256,
  type Signer,
  typedDataDigest,
} from "@intraverse/se-client-signing";

import { bytesFromHash, hashFromBytes } from "../hex.ts";
import { RUNTIME_KEY } from "./player-seed-case.ts";
import { NONE, type Rpc, word } from "./record-rpc.ts";
import { asRecord } from "./verify-body.ts";

type Json = Record<string, unknown>;
type Hex = `0x${string}`;

export const ROOT_REGISTRY = "0x3333333333333333333333333333333333333333";
export const HEAD_SEQ = 12;
export const POSTED_AT = 1_795_780_000;
const SIBLING: Hex = `0x${"5b".repeat(32)}`;
const KIND_NUMBERS: Readonly<Record<string, number>> = {
  created: 1,
  ready: 2,
  closed: 3,
  canceled: 4,
  proof: 5,
};

export const keccakWords = (...words: readonly string[]): Hex =>
  hashFromBytes(
    keccak256(
      bytesFromHash(`0x${words.map(w => w.replace(/^0x/u, "")).join("")}`) ??
        new Uint8Array(),
    ),
  );

export const leafOf = (kind: number, round: string, evidence: string): Hex =>
  keccakWords("00", word(1), word(kind), round, evidence);

export const pairHash = (a: string, b: string): Hex =>
  a < b ? keccakWords(a, b) : keccakWords(b, a);

export type RecordsInput = {
  readonly domain: Domain;
  readonly round: Hex;
  /** The evidence hash of each statement, by kind. */
  readonly hashes: Readonly<Record<string, Hex>>;
  /** The kinds with a proof; the last one when absent. */
  readonly proven?: readonly string[];
  readonly key?: Signer;
  readonly headKey?: Signer;
  readonly version?: number;
  readonly extra?: Json;
};

/** One signed statement, as the body serves it. */
export const statementOf = (
  { domain, round, key = RUNTIME_KEY, version = 1 }: RecordsInput,
  kind: string,
  evidence: Hex,
): Json => ({
  kind,
  evidence,
  signature: key.sign(
    typedDataDigest(
      domainSeparator(domain),
      hashRecordStatement({
        version,
        kind: KIND_NUMBERS[kind] ?? 0,
        roundId: round,
        evidence,
      }),
    ),
  ),
});

/** One proof over a batch of two records, with its signed head. */
export const proofOf = (
  { domain, round, headKey = RUNTIME_KEY }: RecordsInput,
  kind: string,
  evidence: Hex,
  signedHead: Json = {},
): Json => {
  const root = pairHash(
    leafOf(KIND_NUMBERS[kind] ?? 0, round, evidence),
    SIBLING,
  );
  const head = {
    seq: HEAD_SEQ,
    root,
    leafCount: 2,
    prevHead: `0x${"07".repeat(32)}` as const,
    closedAt: 1_795_779_000,
    ...signedHead,
  };
  return {
    kind,
    log: {
      chainId: Number(domain.chainId),
      verifyingContract: domain.verifyingContract,
    },
    seq: HEAD_SEQ,
    root,
    leafIndex: 0,
    path: [SIBLING],
    head: {
      ...head,
      signature: headKey.sign(
        typedDataDigest(
          domainSeparator(domain),
          hashBatchHead({
            ...head,
            seq: BigInt(head.seq),
            closedAt: BigInt(head.closedAt),
          }),
        ),
      ),
    },
  };
};

export const recordsOf = (input: RecordsInput): Json => {
  const kinds = Object.keys(input.hashes);
  const proven = input.proven ?? kinds.slice(-1);
  const hashOf = (kind: string): Hex => input.hashes[kind] ?? SIBLING;
  return {
    form: "batched",
    statements: kinds.map(kind => statementOf(input, kind, hashOf(kind))),
    proofs: proven.map(kind => proofOf(input, kind, hashOf(kind))),
    ...input.extra,
  };
};

/** Records of one form that hold no statement and no proof. */
export const noRecords = (form: "batched" | "per_round"): Json => ({
  form,
  statements: [],
  proofs: [],
});

const firstOf = (list: unknown): Json => {
  const [first]: readonly unknown[] = Array.isArray(list) ? list : [];
  return asRecord(first);
};

/** The records with only their first proof, changed. */
export const proofWith = (records: Json, change: Json): Json => ({
  ...records,
  proofs: [{ ...firstOf(records["proofs"]), ...change }],
});

/** The records with only their first statement, changed. */
export const statementWith = (records: Json, change: Json): Json => ({
  ...records,
  statements: [{ ...firstOf(records["statements"]), ...change }],
});

/** `rootOf`'s answer: seq, posted at, leaf count, void. */
export const rootAnswer = (
  seq: number = HEAD_SEQ,
  leafCount = 2,
  isVoid = false,
  postedAt: number = POSTED_AT,
): Hex =>
  `0x${word(seq)}${word(postedAt)}${word(leafCount)}${word(isVoid ? 1 : 0)}`;
export const NO_ROOT: Hex = `0x${"00".repeat(4 * 32)}`;
export const NO_CONFIG_ROUND: Hex = `0x${"00".repeat(8 * 32)}`;

export type ChainAnswers = {
  readonly getRound?: unknown;
  readonly rootOf?: unknown;
  readonly gameTerms?: unknown;
};

const SELECTORS = {
  "0xdd2be61d": "getRound",
  "0xb7d225a6": "rootOf",
  "0xb24f5dd7": "gameTerms",
} as const;
const isSelector = (text: string): text is keyof typeof SELECTORS =>
  Object.hasOwn(SELECTORS, text);

export type ChainCall = { readonly to: string; readonly data: string };

const callOf = (body: unknown): ChainCall => {
  const params = asRecord(body)["params"];
  const [call]: readonly unknown[] = Array.isArray(params) ? params : [];
  const { to, data } = asRecord(call);
  return { to: String(to), data: String(data) };
};

/** An endpoint that answers by the function called; `undefined` is no answer. */
export const chain = (
  answers: ChainAnswers = {},
): Rpc & { readonly asked: readonly (ChainCall & { name: string })[] } => {
  const calls: unknown[] = [];
  const asked: (ChainCall & { name: string })[] = [];
  const given: Required<ChainAnswers> = {
    getRound: NONE,
    rootOf: rootAnswer(),
    gameTerms: undefined,
    ...answers,
  };
  const doFetch: typeof fetch = (_url, init) => {
    const body: unknown = JSON.parse(String(init?.body));
    const { to, data } = callOf(body);
    calls.push(body);
    const selector = data.slice(0, 10);
    const name = isSelector(selector) ? SELECTORS[selector] : undefined;
    asked.push({ to, data, name: name ?? "unknown" });
    const result = name === undefined ? undefined : given[name];
    return Promise.resolve(
      new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result }), {
        status: result === undefined ? 503 : 200,
      }),
    );
  };
  return { calls, asked, fetch: doFetch };
};
