// The vendored rounds' sources (player-seed-round.ts): the commitment, start
// and receipt vectors read at run time, and the Snapshot's records built from them.

import type { ReceiptWire, SeedCaseName } from "./player-seed-round.ts";
import {
  playerStartV2File,
  roundCommitmentFile,
  roundSeedVector,
  snapshotV2Input,
} from "./vectors.ts";

export type Json = Record<string, unknown>;

export const isRecord = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const at = (record: Json, key: string, where: string): Json => {
  const value = record[key];
  if (!isRecord(value)) throw new Error(`${where}: no ${key}`);
  return value;
};

export const text = (record: Json, key: string, where: string): string => {
  const value = record[key];
  if (typeof value !== "string") throw new TypeError(`${where}: no ${key}`);
  return value;
};

export const list = (record: Json, key: string, where: string): Json[] => {
  const value = record[key];
  if (!Array.isArray(value)) throw new TypeError(`${where}: no ${key}`);
  return (value as unknown[]).map(item => {
    if (!isRecord(item)) throw new TypeError(`${where}: not a record`);
    return item;
  });
};

export const named = (
  entries: readonly Json[],
  name: string,
  where: string,
): Json => {
  const found = entries.find(entry => entry["name"] === name);
  if (found === undefined) throw new Error(`${where}: no vector "${name}"`);
  return found;
};

export const clone = <T>(value: T): T => structuredClone(value);

export const lower = (hex: string): string => hex.toLowerCase();

export const asciiOf = (bytes32: string): string =>
  Buffer.from(bytes32.slice(2), "hex").toString("latin1").replace(/\0+$/u, "");

export const uuidOf = (bytes32: string): string => {
  const hex = bytes32.slice(2, 34);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

const COMMITMENTS = (): Json[] =>
  list(roundCommitmentFile(), "positive", "round-commitment/v1");
const STARTS = (): Json[] =>
  list(playerStartV2File("vectors"), "positive", "player-start/v2");
export const RECEIPTS = (): Json[] =>
  list(playerStartV2File("start-receipts"), "positive", "start-receipts");

/** The kernel `round-seed` vector of this fresh and typed hex. */
export const seedOf = (
  typedHex: string,
): { readonly roundSeed: string; readonly seedHash: string } | undefined => {
  const typed = typedHex.replace(/^0x/u, "");
  const name =
    typed === ""
      ? "typed-empty"
      : typed === "61"
        ? "typed-one-byte"
        : typed.length === 128
          ? "typed-64-bytes"
          : undefined;
  if (name === undefined) return undefined;
  const { expected } = roundSeedVector(name);
  return {
    roundSeed: `0x${expected["roundSeed"] ?? ""}`,
    seedHash: `0x${expected["seedHash"] ?? ""}`,
  };
};

/** A record of a vector as the Snapshot spells its `openingRecord`. */
export const openingRecordOf = (record: Json, book: boolean): Json => {
  const common = {
    roundId: text(record, "roundId", "record"),
    playerRef: text(record, "playerRef", "record"),
    currency: asciiOf(text(record, "currency", "record")),
    betAmount: text(record, "betAmount", "record"),
    gameId: record["gameId"],
    gameVersion: record["gameVersion"],
    circuitVersion: record["circuitVersion"],
    roundSecretHash: text(record, "roundSecretHash", "record"),
  };
  if (!book) {
    return {
      kind: "newRound",
      ...common,
      randomnessTarget: text(record, "randomnessTarget", "record"),
      actionKey: lower(text(record, "actionKey", "record")),
      payoutTermsHash: text(record, "payoutTermsHash", "record"),
    };
  }
  const pkg = at(record, "package", "record");
  return {
    kind: "newDrawRound",
    ...common,
    randomnessTarget: { source: "player-seed", chainId: 0, blockNumber: 0 },
    package: {
      packageHash: text(pkg, "packageHash", "record"),
      merkleRoot: text(pkg, "merkleRoot", "record"),
      entryCount: String(pkg["entryCount"]),
      totalWeight: String(pkg["totalWeight"]),
      drawAlgorithmVersion: pkg["drawAlgorithmVersion"],
    },
  };
};

/**
 * A `book-on-config` record: the Snapshot's `NewDrawRound` over the config
 * round.
 */
export const bookRecordOnConfig = (config: Json): Json => {
  const base = clone(
    at(
      at(snapshotV2Input("book-lifecycle-starting-waiting"), "proofs", "v2"),
      "openingRecord",
      "v2",
    ),
  );
  return {
    ...base,
    roundId: config["roundId"],
    playerRef: config["playerRef"],
    currency: config["currency"],
    betAmount: config["betAmount"],
    gameId: config["gameId"],
    gameVersion: config["gameVersion"],
    circuitVersion: config["circuitVersion"],
    roundSecretHash: config["roundSecretHash"],
  };
};

export type Source = {
  readonly commitment: Json;
  readonly start: Json;
  /** The domain the commitment is signed under. */
  readonly domain: Json;
  /** The vector's record (hex fields, as the registry encodes it). */
  readonly record: Json;
  readonly book: boolean;
};

export const sourceOf = (name: SeedCaseName): Source => {
  const commitments = COMMITMENTS();
  const starts = STARTS();
  const configCommitment = named(commitments, "config", "round-commitment/v1");
  const typed0 = named(starts, "typed-0-bytes", "player-start/v2");
  switch (name) {
    case "config":
    case "book-on-config": {
      return {
        commitment: configCommitment,
        start: typed0,
        domain: at(configCommitment, "domain", "config"),
        record: at(configCommitment, "record", "config"),
        book: false,
      };
    }
    case "config-typed": {
      const start = named(starts, "typed-1-byte", "player-start/v2");
      return {
        commitment: at(start, "commitment", "typed-1-byte"),
        start,
        domain: at(start, "domain", "typed-1-byte"),
        record: at(
          at(start, "commitment", "typed-1-byte"),
          "record",
          "typed-1-byte",
        ),
        book: false,
      };
    }
    case "book": {
      const commitment = named(commitments, "book", "round-commitment/v1");
      return {
        commitment,
        // Its start is the player's `fresh` with no typed text, as the config
        // round's is; the start's digest under the draw registry's domain is
        // no vector (`startDigest` is `undefined`).
        start: typed0,
        domain: at(commitment, "domain", "book"),
        record: at(commitment, "record", "book"),
        book: true,
      };
    }
    default: {
      const start = named(starts, "typed-64-bytes", "player-start/v2");
      return {
        commitment: at(start, "commitment", "typed-64-bytes"),
        start,
        domain: at(start, "domain", "typed-64-bytes"),
        record: at(
          at(start, "commitment", "typed-64-bytes"),
          "record",
          "typed-64-bytes",
        ),
        book: true,
      };
    }
  }
};

export const receiptWire = (entry: Json): ReceiptWire => {
  const message = at(entry, "message", "receipt");
  return {
    start: text(message, "start", "receipt"),
    standing: text(message, "standing", "receipt"),
    result: Number(message["result"]),
    receivedAt: Number(message["receivedAt"]),
    signature: text(entry, "signature", "receipt"),
  };
};
