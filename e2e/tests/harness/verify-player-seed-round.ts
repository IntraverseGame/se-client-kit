// VT-25's harness: the verify API's body of the config round of the vendored
// `player-start/v2` `typed-0-bytes` vector, the player's evidence of it as the
// link's fragment spells it (V-36), the opening record's words, and a record
// JSON-RPC endpoint (V-39). Written here as glue, as the verify app's own unit
// fixtures are (apps/verify/src/fixtures/player-seed-*.ts, which e2e cannot
// import): no vendored vector is a verify API body for that rule set.
//
// - Seed: the kernel's `round-seed` vector `typed-empty` (the round seed and its
//   hash). The one-step, two-option round's losing option is 1: derived once with
//   the verify app's `stepsDerive` from that seed (e2e has no Keccak-256), and
//   checked by the page's own check 17 against its kernel.
// - Record: the registry's `getRound(bytes32)` answer for a Preparing config
//   round, whose evidence hash is the opening record's hash, the commitment's
//   `recordHash`; the words are the config registry's eight (record-codec.ts).

import type { BrowserContext, Route } from "@playwright/test";

import { WRAPPER_ORIGIN } from "./origins.ts";
import { playerStartV2File, roundSeedVector } from "./vectors.ts";

export type Json = Record<string, unknown>;

const isRecord = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const rec = (value: unknown): Json => {
  if (!isRecord(value))
    throw new TypeError("a vendored vector is not an object");
  return value;
};

export const list = (value: unknown): readonly Json[] =>
  Array.isArray(value) ? (value as unknown[]).map(item => rec(item)) : [];

export const SEED_ROUND_ID = "0192f0c4-a1b2-7c3d-8e9f-00112233aabb";
export const CONFIG_REGISTRY = "0x1111111111111111111111111111111111111111";
export const DRAW_REGISTRY = "0x2222222222222222222222222222222222222222";
export const ENGINE_SIGNER = "0x2B5AD5c4795c026514f8317c7a215E218DcCD6cF";
export const RECORD_URL = "https://record.e2e.test/rpc";
/** The accepted receipt's `receivedAt`, and the hours the record may be late. */
export const RECEIVED_AT = 1_795_773_600;
export const RECORD_WINDOW_HOURS = 25;
/** The losing option of the round seed (see the header). */
const LOSER = 1;

const vector = (): { start: Json; receipt: Json } => {
  const start = list(playerStartV2File("vectors")["positive"]).find(
    entry => entry["name"] === "typed-0-bytes",
  );
  const receipt = list(playerStartV2File("start-receipts")["positive"]).find(
    entry => entry["name"] === "accepted",
  );
  if (start === undefined || receipt === undefined) {
    throw new Error(
      "the vendored typed-0-bytes start or accepted receipt is gone",
    );
  }
  return { start, receipt };
};

const text = (obj: Json, key: string): string => String(obj[key]);

/** The commitment as the verify API's body spells it. */
const commitmentOf = (): Json => {
  const commitment = rec(vector().start["commitment"]);
  const message = rec(commitment["message"]);
  return {
    ...message,
    digest: text(commitment, "digest"),
    signature: text(commitment, "signature"),
    startDeadline: Number(message["startDeadline"]),
    actionKey: text(message, "actionKey").toLowerCase(),
  };
};

const word = (value: string | number | bigint): string =>
  typeof value === "string"
    ? value.replace(/^0x/u, "").toLowerCase().padStart(64, "0")
    : value.toString(16).padStart(64, "0");

/** `abi.encode(NewRound)` of the vector's record (config). */
const openingRecordWords = (): string => {
  const record = rec(rec(vector().start["commitment"])["record"]);
  return `0x${[
    word(text(record, "roundId")),
    word(text(record, "playerRef")),
    word(text(record, "currency")),
    word(BigInt(text(record, "betAmount"))),
    word(Number(record["gameId"])),
    word(Number(record["gameVersion"])),
    word(Number(record["circuitVersion"])),
    word(text(record, "roundSecretHash")),
    word(text(record, "randomnessTarget")),
    word(text(record, "actionKey")),
    word(text(record, "payoutTermsHash")),
  ].join("")}`;
};

/** The recordHash the commitment signs: what a Preparing record holds. */
export const RECORD_HASH = (): string => text(commitmentOf(), "recordHash");

const SEED = (): { roundSeed: string; seedHash: string } => {
  const { expected } = roundSeedVector("typed-empty");
  return {
    roundSeed: `0x${expected["roundSeed"] ?? ""}`,
    seedHash: `0x${expected["seedHash"] ?? ""}`,
  };
};

/** A lost config round under `player-seed`, as the verify API serves it. */
export const playerSeedBody = (mutate?: (body: Json) => void): Json => {
  const { start, receipt } = vector();
  const secret = text(start, "secret");
  const { roundSeed, seedHash } = SEED();
  const receiptMessage = rec(receipt["message"]);
  const body: Json = {
    roundId: SEED_ROUND_ID,
    status: "lost",
    closed: true,
    kernel: {
      name: "the SuperEngine fairness kernel",
      version: 1,
      vectorSets: [],
    },
    game: {
      gameCode: "coin-flip",
      gameId: 7,
      gameVersion: 2,
      packageHash: `0x${"aa".repeat(32)}`,
      terms: {
        nodes: [{ options: 2, losers: 1, next: [] }],
        houseEdgeWad: "20000000000000000",
        maxMultiplierMilli: 1_000_000,
      },
    },
    shape: [],
    bet: { amount: "25000000", currency: "USD", decimals: 6 },
    payout: { amount: "0", currency: "USD", decimals: 6 },
    seedHash,
    reveal: { roundSecret: secret, seed: roundSeed },
    actions: [],
    recomputed: {
      kind: "lost",
      steps: [{ node: 0, option: LOSER, losers: [LOSER], survived: false }],
    },
    checks: [],
    startRule: "player-seed",
    playerSeed: {
      commitment: commitmentOf(),
      openingRecord: openingRecordWords(),
      starts: [
        {
          start: {
            ...rec(start["message"]),
            digest: text(start, "digest"),
            signature: text(start, "signature"),
          },
          receipt: {
            ...receiptMessage,
            result: 1,
            receivedAt: Number(receiptMessage["receivedAt"]),
            signature: text(receipt, "signature"),
          },
        },
      ],
    },
  };
  mutate?.(body);
  return body;
};

/** A signed message as the link's fragment spells it: uint64 as decimal text. */
const asFragment = (message: Json, drop: readonly string[]): Json =>
  Object.fromEntries(
    Object.entries(message)
      .filter(([key]) => !drop.includes(key))
      .map(([key, value]) => [
        key,
        key === "startDeadline" || key === "receivedAt" ? String(value) : value,
      ]),
  );

/** The player's evidence of the round (W-85), the closed list. */
export const playerEvidence = (): Json => {
  const { start, receipt } = vector();
  const commitment = commitmentOf();
  return {
    roundId: SEED_ROUND_ID,
    fresh: text(rec(start["message"]), "fresh"),
    typed: "",
    commitment: {
      message: asFragment(commitment, ["digest", "signature"]),
      signature: text(commitment, "signature"),
    },
    start: {
      message: rec(start["message"]),
      signature: text(start, "signature"),
    },
    receipt: {
      message: asFragment({ ...rec(receipt["message"]), result: 1 }, [
        "signature",
      ]),
      signature: text(receipt, "signature"),
    },
    secret: text(start, "secret"),
  };
};

/** The link's fragment for `evidence` (V-36). */
export const fragmentOf = (evidence: Json): string =>
  `se.evidence.v1.${Buffer.from(JSON.stringify(evidence)).toString("base64url")}`;

/** The config registry's `getRound` answer: eight words (record-codec.ts). */
export const recordAnswer = (
  status: number,
  evidenceHash: string,
  actionKey: string,
): string =>
  `0x${[
    word(status),
    word(0),
    word(0),
    word(0),
    word(status === 0 ? 0 : 1_795_773_900),
    word(actionKey),
    word(evidenceHash),
    word(0),
  ].join("")}`;

const calldataOf = (body: unknown): string => {
  const params = rec(body)["params"];
  const [call]: readonly unknown[] = Array.isArray(params) ? params : [];
  return String(rec(call)["data"]);
};

/** Serves the record endpoint: each `eth_call` is answered with `result`. */
export const serveRecordEndpoint = async (
  context: BrowserContext,
  result: string | ((calldata: string) => string),
): Promise<{ readonly calls: () => readonly unknown[] }> => {
  const calls: unknown[] = [];
  const headers = {
    "access-control-allow-origin": WRAPPER_ORIGIN,
    "access-control-allow-headers": "content-type",
    "access-control-allow-methods": "POST, OPTIONS",
  };
  await context.route(RECORD_URL, (route: Route) => {
    if (route.request().method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers });
    }
    const body: unknown = JSON.parse(route.request().postData() ?? "null");
    calls.push(body);
    return route.fulfill({
      status: 200,
      headers: { ...headers, "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: rec(body)["id"],
        result: typeof result === "string" ? result : result(calldataOf(body)),
      }),
    });
  });
  return { calls: () => calls };
};

export const ACTION_KEY = (): string => text(commitmentOf(), "actionKey");
