// Test-only. PAGE-WRITTEN FIXTURES (glue only) for a `player-seed` round
// (V-38): no vendored vector is a verify API body for that rule set, so the body
// is built here from the vendored `player-start/v2` vectors (the commitment, the
// start by the action key, and the receipts by the runtime key, all under the
// vendored registry domains) and the page's own kernel (the round seed, the
// drawn row, and the payout it settles with, each pinned by its own vendored
// vectors). The opening record is rebuilt from the vector's `record` and must
// hash to the commitment's `recordHash`.

import {
  playerStartVectors,
  roundCommitmentVectors,
} from "@intraverse/se-client-contracts/testing";
import {
  createSigner,
  type Evidence,
  type Domain,
  domainSeparator,
  hashStartReceipt,
  playerSeedStartDigest,
  type Signer,
  typedDataDigest,
} from "@intraverse/se-client-signing";

import { bytesFromHash } from "../hex.ts";
import { encodeRecord, rebuiltBook } from "./player-seed-record.ts";
import { asRecord } from "./verify-body.ts";

type Json = Record<string, unknown>;

/** The vectors' round: `0x0192f0c4a1b27c3d8e9f00112233aabb` and zeros. */
export const SEED_ROUND_ID = "0192f0c4-a1b2-7c3d-8e9f-00112233aabb";
/** The runtime key's address (private key 2): the engine signer. */
export const ENGINE_SIGNER = "0x2B5AD5c4795c026514f8317c7a215E218DcCD6cF";
export const CONFIG_REGISTRY = "0x1111111111111111111111111111111111111111";
export const DRAW_REGISTRY = "0x2222222222222222222222222222222222222222";
export const RECORD_URL = "https://record.example/rpc";

export const rec = (value: unknown): Json => asRecord(value);
export const hexOf = (obj: Json, key: string): string => String(obj[key]);

const startVectors = (): readonly Json[] =>
  (rec(playerStartVectors.v2["vectors"])["positive"] as readonly Json[]) ?? [];
const receiptVectors = (): readonly Json[] =>
  (rec(playerStartVectors.v2["start-receipts"])[
    "positive"
  ] as readonly Json[]) ?? [];

const named = (list: readonly Json[], name: string): Json => {
  const found = list.find(v => v["name"] === name);
  if (found === undefined) throw new TypeError(`no vector ${name}`);
  return found;
};

const keyOf = (n: bigint): string => n.toString(16).padStart(64, "0");
const fromKey = (n: bigint): Signer =>
  createSigner({
    random: () => bytesFromHash(`0x${keyOf(n)}`) as Uint8Array,
  });

/** The round's action key: it signs the start and the actions. */
export const ACTION_KEY = fromKey(1n);
/** The engine's key: it signs commitments, receipts, statements, and heads. */
export const RUNTIME_KEY = fromKey(2n);
/** The demo key (private key 3), the demo signer's (ADR-021). */
export const DEMO_KEY = fromKey(3n);
/** The demo domain a demo round signs under: the demo chain, the demo key. */
export const demoDomain: Domain = {
  name: "SuperEngine",
  version: "1",
  chainId: 0x44454d4fn,
  verifyingContract: DEMO_KEY.address.toLowerCase() as never,
};

const commitmentVectors = (): readonly Json[] =>
  rec(roundCommitmentVectors.v1["vectors"])["positive"] as readonly Json[];

const receiptOf = (
  round: string,
  start: string,
  standing: string,
  result: number,
  receivedAt: number,
  domain: Domain,
  key: Signer,
): Json => {
  const message = {
    round,
    start,
    standing,
    result,
    receivedAt: String(receivedAt),
  };
  const digest = typedDataDigest(
    domainSeparator(domain),
    hashStartReceipt(message as never),
  );
  return {
    round,
    start,
    standing,
    result,
    receivedAt,
    signature: key.sign(digest),
  };
};

/**
 * One case, the commitment with its opening record, the start by the action key
 * (private key 1), and an accepted receipt by the runtime key (private key 2).
 * The config case is the vendored `player-start/v2` `typed-0-bytes` as it is;
 * the book case signs the vendored `round-commitment/v1` book commitment's
 * start and receipt here, under the draw registry domain.
 */
export const seedCase = (
  kind: "config" | "book" = "config",
  /** A book round signed by another key under another domain (a demo round). */
  signing?: { readonly domain: Domain; readonly key: Signer },
) => {
  const book = kind === "book";
  const key = signing?.key ?? RUNTIME_KEY;
  const vector = book
    ? named(commitmentVectors(), "book")
    : named(startVectors(), "typed-0-bytes");
  const domain: Domain = signing?.domain ?? {
    name: "SuperEngine",
    version: "1",
    chainId: 31337n,
    verifyingContract: (book ? DRAW_REGISTRY : CONFIG_REGISTRY) as never,
  };
  const base = book ? vector : rec(vector["commitment"]);
  const source = book
    ? rebuiltBook(base, domain, digest => key.sign(digest))
    : base;
  const message = rec(source["message"]);
  const commitment: Json = {
    ...message,
    digest: hexOf(source, "digest"),
    signature: hexOf(source, "signature"),
    startDeadline: Number(message["startDeadline"]),
    // The document spells addresses in lowercase.
    actionKey: hexOf(message, "actionKey").toLowerCase(),
  };
  const fresh = hexOf(vector, "fresh");
  const startMessage = book
    ? {
        round: hexOf(message, "round"),
        commitment: hexOf(source, "digest"),
        fresh,
        typed: "0x",
      }
    : rec(vector["message"]);
  const startDigest = book
    ? playerSeedStartDigest(domain, startMessage as never)
    : hexOf(vector, "digest");
  const start: Json = {
    ...startMessage,
    digest: startDigest,
    signature: book
      ? ACTION_KEY.sign(startDigest as never)
      : hexOf(vector, "signature"),
  };
  const receipt = book
    ? receiptOf(
        hexOf(message, "round"),
        startDigest,
        startDigest,
        1,
        Number(message["startDeadline"]) - 10,
        domain,
        key,
      )
    : (() => {
        const r = named(receiptVectors(), "accepted");
        return {
          ...rec(r["message"]),
          signature: hexOf(r, "signature"),
          result: 1,
          receivedAt: Number(rec(r["message"])["receivedAt"]),
        };
      })();
  return {
    domain,
    secret: hexOf(vector, "secret"),
    commitment,
    record: encodeRecord(rec(source["record"]), book),
    start,
    receipt,
    /** A receipt by the runtime key of another result, for the same start. */
    receiptWith: (
      result: number,
      receivedAt: number,
      standing?: string,
    ): Json =>
      receiptOf(
        hexOf(message, "round"),
        startDigest,
        standing ?? startDigest,
        result,
        receivedAt,
        domain,
        key,
      ),
  };
};

export const HASH = (byte: string): string => `0x${byte.repeat(32)}`;

/**
 * A signed message as the link's fragment spells it: uint64 values as decimal
 * text.
 */
export const fragmentMessage = (j: Json, drop: readonly string[]): Json =>
  Object.fromEntries(
    Object.entries(j)
      .filter(([k]) => !drop.includes(k))
      .map(([k, v]) => [
        k,
        k === "startDeadline" || k === "receivedAt" ? String(v) : v,
      ]),
  );

/** The player's evidence of the vendored case (the link's, W-85). */
export const linkedEvidence = (
  overrides: Partial<Evidence> = {},
  roundId: string = SEED_ROUND_ID,
  kind: "config" | "book" = "config",
): Evidence => {
  const c = seedCase(kind);
  return {
    roundId,
    fresh: hexOf(c.start, "fresh") as `0x${string}`,
    typed: "",
    commitment: {
      message: fragmentMessage(c.commitment, ["digest", "signature"]) as never,
      signature: hexOf(c.commitment, "signature") as `0x${string}`,
    },
    start: {
      message: fragmentMessage(c.start, ["digest", "signature"]) as never,
      signature: hexOf(c.start, "signature") as `0x${string}`,
    },
    receipt: {
      message: fragmentMessage(c.receipt, ["signature"]) as never,
      signature: hexOf(c.receipt, "signature") as `0x${string}`,
    },
    secret: c.secret as `0x${string}`,
    ...overrides,
  };
};
