// VT-23: the opening record (V-38, V-39) rebuilt from the vendored
// `round-commitment/v1` records: its keccak256 is the commitment's
// `recordHash`, and a record that is not canonical for its kind is no record.

import { describe, expect, it } from "vitest";

import { seedCase } from "./fixtures/player-seed-case.ts";
import { readOpeningRecord } from "./opening-record.ts";

const config = seedCase("config");
const draw = seedCase("book");
const swap = (hex: string, word: number, value: string): string =>
  `${hex.slice(0, 2 + word * 64)}${value}${hex.slice(2 + (word + 1) * 64)}`;

describe("the opening record", () => {
  it("hashes to the commitment's recordHash, for a config round and a drawn one", () => {
    expect(readOpeningRecord(config.record, "config")?.hash).toBe(
      config.commitment["recordHash"],
    );
    expect(readOpeningRecord(draw.record, "draw")?.hash).toBe(
      draw.commitment["recordHash"],
    );
  });

  it("reads the words it compares", () => {
    expect(readOpeningRecord(config.record, "config")).toMatchObject({
      kind: "config",
      bet: 25_000_000n,
      gameId: 7n,
      gameVersion: 2n,
      actionKey: "0x7e5f4552091a69125d5dfcb7b8c2659029395bdf",
      randomnessTarget: config.commitment["playerSeedHash"],
    });
    expect(readOpeningRecord(draw.record, "draw")).toMatchObject({
      kind: "draw",
      target: { chainId: 0n, blockNumber: 0n },
      package: { entryCount: 3n, totalWeight: 1_000_000n },
    });
  });

  it.each([
    [
      "a record of the other kind",
      () => readOpeningRecord(config.record, "draw"),
    ],
    [
      "a record one byte short",
      () => readOpeningRecord(config.record.slice(0, -2), "config"),
    ],
    [
      "a bet above uint128",
      () =>
        readOpeningRecord(swap(config.record, 3, "ff".repeat(32)), "config"),
    ],
    [
      "a game id above uint32",
      () =>
        readOpeningRecord(
          swap(config.record, 4, "01".padStart(64, "0").replace(/^0/u, "1")),
          "config",
        ),
    ],
    [
      "an action key with bytes above 20",
      () =>
        readOpeningRecord(swap(config.record, 9, "ab".repeat(32)), "config"),
    ],
    ["text that is not hex", () => readOpeningRecord("0xzz", "config")],
  ])("is no record: %s", (_, read) => {
    expect(read()).toBeUndefined();
  });
});
