// The player-seed hashes (W-83, W-84; T-62) against the kernel's `round-seed`
// vectors and the `player-start/v2` vectors: every vector positive and
// negative, the seed hash never equal to `H(s)` for the vector inputs, and the
// commitment refused when they are equal.

import { describe, expect, it } from "vitest";

import { codeOf } from "./fixtures/helpers.ts";
import {
  commitmentFile,
  list,
  roundSeedFile,
  startFile,
} from "./fixtures/seeded-vectors.ts";
import { at, hex, record, text } from "./fixtures/vectors.ts";
import type { Hex } from "./hex.ts";
import {
  hashPlayerSeed,
  hashRoundSeed,
  hashRoundSecret,
  mixPlayerSeed,
  roundSeed,
  typedSeedHex,
} from "./player-seed.ts";
import { sha256 } from "./sha256.ts";

const prefixed = (value: string): Hex => `0x${value}`;
const vectors = list(roundSeedFile, "vectors", "round-seed");
const named = (entry: (typeof vectors)[number]): string =>
  text(entry, "vector", "round-seed");
const fieldsOf = (entry: (typeof vectors)[number]) => {
  const input = record(at(entry, "input", named(entry)), "input");
  return {
    roundId: prefixed(text(input, "roundId", "input")),
    secret: prefixed(text(input, "secret", "input")),
    fresh: prefixed(text(input, "fresh", "input")),
    typed: prefixed(text(input, "typed", "input")),
  };
};
const expectedOf = (entry: (typeof vectors)[number]) =>
  record(at(entry, "expected", named(entry)), "expected");

const derive = (input: ReturnType<typeof fieldsOf>) => {
  const playerSeed = mixPlayerSeed(input.fresh, input.typed);
  return {
    playerSeed,
    playerSeedHash: hashPlayerSeed(playerSeed),
    secretHash: hashRoundSecret(input.secret),
    roundSeed: roundSeed(input.roundId, input.secret, playerSeed),
  };
};

const good = vectors.filter(v => !named(v).includes("/error-"));
const bad = vectors.filter(v => named(v).includes("/error-"));

describe("the kernel round-seed vectors", () => {
  it("has positive and negative vectors", () => {
    expect(good.length).toBeGreaterThan(5);
    expect(bad.length).toBe(5);
  });

  it.each(good.map(v => [named(v), v] as const))("%s", (_, entry) => {
    const got = derive(fieldsOf(entry));
    const want = expectedOf(entry);
    expect(got.playerSeed).toBe(prefixed(text(want, "playerSeed", "expected")));
    expect(got.playerSeedHash).toBe(
      prefixed(text(want, "playerSeedHash", "expected")),
    );
    expect(got.secretHash).toBe(prefixed(text(want, "secretHash", "expected")));
    expect(got.roundSeed).toBe(prefixed(text(want, "roundSeed", "expected")));
    expect(hashRoundSeed(got.roundSeed)).toBe(
      prefixed(text(want, "seedHash", "expected")),
    );
  });

  it.each(bad.map(v => [named(v), v] as const))("%s is refused", (_, entry) => {
    expect(codeOf(() => derive(fieldsOf(entry)))).toBe("invalid-input");
  });

  it("never gives a seed hash equal to H(s) (T-62)", () => {
    for (const entry of good) {
      const got = derive(fieldsOf(entry));
      expect(got.playerSeedHash).not.toBe(got.secretHash);
    }
    // The same 32 bytes: the tag alone keeps the two hashes apart.
    const same = prefixed("59".repeat(32));
    expect(hashPlayerSeed(same)).not.toBe(hashRoundSecret(same));
  });

  it("takes the typed bytes as given, with no normalization", () => {
    const fresh = prefixed("59".repeat(32));
    expect(mixPlayerSeed(fresh, prefixed("636166c3a9"))).not.toBe(
      mixPlayerSeed(fresh, prefixed("63616665cc81")),
    );
  });
});

describe("the player-start/v2 vectors' seeds", () => {
  it("reproduce the player seed, its hash, and H(s) of every case", () => {
    for (const entry of list(startFile, "positive", "player-start/v2")) {
      const where = text(entry, "name", "player-start/v2");
      const message = record(at(entry, "message", where), where);
      const fresh = hex(message, "fresh", where);
      const typed = hex(message, "typed", where);
      const playerSeed = mixPlayerSeed(fresh, typed);
      expect(playerSeed).toBe(hex(entry, "playerSeed", where));
      expect(hashPlayerSeed(playerSeed)).toBe(
        hex(entry, "playerSeedHash", where),
      );
      expect(hashRoundSecret(hex(entry, "secret", where))).toBe(
        hex(entry, "secretHash", where),
      );
    }
  });

  it("reproduce each round-commitment case's seed values", () => {
    for (const entry of list(commitmentFile, "positive", "round-commitment")) {
      const where = text(entry, "name", "round-commitment");
      const playerSeed = mixPlayerSeed(
        hex(entry, "fresh", where),
        hex(entry, "typed", where),
      );
      expect(playerSeed).toBe(hex(entry, "playerSeed", where));
      const message = record(at(entry, "message", where), where);
      expect(hashPlayerSeed(playerSeed)).toBe(
        hex(message, "playerSeedHash", where),
      );
      expect(hashRoundSecret(hex(entry, "secret", where))).toBe(
        hex(message, "secretHash", where),
      );
    }
  });
});

describe("the inputs", () => {
  it("refuse a typed seed over 64 bytes, a lone surrogate, and a bad length", () => {
    const fresh = prefixed("59".repeat(32));
    expect(codeOf(() => mixPlayerSeed(fresh, prefixed("61".repeat(65))))).toBe(
      "invalid-input",
    );
    expect(codeOf(() => typedSeedHex("a".repeat(65)))).toBe("invalid-input");
    expect(codeOf(() => typedSeedHex("\uD800"))).toBe("invalid-input");
    expect(typedSeedHex("é")).toBe("0xc3a9");
    expect(typedSeedHex("")).toBe("0x");
    expect(codeOf(() => mixPlayerSeed("0x59", "0x"))).toBe("invalid-input");
    expect(codeOf(() => sha256("x" as never))).toBe("invalid-input");
  });
});
