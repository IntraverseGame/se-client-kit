// `T_0` of a config round (W-86, W-15): `keccak256(recordHash ‖ seedHash)` from
// the commitment's record hash and the Snapshot's seed hash, over the
// `player-start/v2` vectors' rounds; and the config commitment's record hash is
// the `NewRound`'s.

import { keccak_256 } from "@noble/hashes/sha3.js";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils.js";
import { describe, expect, it } from "vitest";

import {
  commitmentOf,
  list,
  messageOf,
  must,
  startFile,
} from "./fixtures/seeded-vectors.ts";
import { at, hex, record, text } from "./fixtures/vectors.ts";
import { hashNewRound } from "./messages.ts";
import { hashRoundSeed, roundSeed } from "./player-seed.ts";
import { configTranscriptRoot } from "./seeded-start.ts";

const where = "player-start/v2";
const positive = list(startFile, "positive", where);
const nameOf = (entry: Record<string, unknown>): string =>
  text(entry, "name", where);

const keccakHex = (...parts: string[]): string =>
  `0x${bytesToHex(keccak_256(hexToBytes(parts.map(p => p.slice(2)).join(""))))}`;

describe("the config transcript root", () => {
  it.each(positive.map(v => [nameOf(v), v] as const))(
    "%s: gives T_0 from the commitment's record hash and the seed hash",
    (_, entry) => {
      const round = hex(messageOf(entry, where), "round", where);
      const commitment = commitmentOf(
        messageOf(record(at(entry, "commitment", where), where), where),
        where,
      );
      const seedHash = hashRoundSeed(
        roundSeed(
          round,
          hex(entry, "secret", where),
          hex(entry, "playerSeed", where),
        ),
      );
      expect(configTranscriptRoot(commitment.recordHash, seedHash)).toBe(
        keccakHex(commitment.recordHash, seedHash),
      );
    },
  );

  it("has a config commitment whose record hash is the NewRound's", () => {
    const commitmentEntry = record(
      at(must(positive[0], "positive"), "commitment", where),
      where,
    );
    expect(
      hashNewRound(
        record(at(commitmentEntry, "record", where), where) as never,
      ),
    ).toBe(commitmentOf(messageOf(commitmentEntry, where), where).recordHash);
  });

  it("has a config commitment whose record hash is the NewRound's", () => {
    const commitmentEntry = record(
      at(must(positive[0], "positive"), "commitment", where),
      where,
    );
    expect(
      hashNewRound(
        record(at(commitmentEntry, "record", where), where) as never,
      ),
    ).toBe(commitmentOf(messageOf(commitmentEntry, where), where).recordHash);
  });
});
