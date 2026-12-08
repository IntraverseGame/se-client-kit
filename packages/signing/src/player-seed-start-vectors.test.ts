// The backend's `player-start/v2` vectors and receipt vectors (W-86; T-62),
// replayed byte for byte: `PlayerSeedStart`'s type, hashes, digest and the
// action key's exact signature; the receipt's; and every negative case refused
// as it says. Also `T_0` from a commitment's record hash and a seed hash.

import { describe, expect, it } from "vitest";

import { codeOf } from "./fixtures/helpers.ts";
import { START_ACTION_KEY, scriptedRandom } from "./fixtures/keys.ts";
import {
  commitmentFile,
  commitmentOf,
  domainOf,
  list,
  messageOf,
  must,
  seedStartOf,
  startFile,
} from "./fixtures/seeded-vectors.ts";
import { at, hex, record, text } from "./fixtures/vectors.ts";
import { domainSeparator } from "./messages.ts";
import { hashPlayerSeed, mixPlayerSeed } from "./player-seed.ts";
import {
  hashPlayerSeedStart,
  playerSeedStartDigest,
  recoverPlayerSeedStart,
  roundCommitmentDigest,
  signPlayerSeedStart,
  verifyPlayerSeedStart,
  verifyRoundCommitment,
} from "./seeded-start.ts";
import { createSigner } from "./signer.ts";

const where = "player-start/v2";
const actionKey = createSigner({ random: scriptedRandom(START_ACTION_KEY) });
const signer = hex(startFile, "signer", where);
const positive = list(startFile, "positive", where);
const negative = list(startFile, "negative", where);

type Entry = Record<string, unknown>;
const nameOf = (entry: Entry): string => text(entry, "name", where);
const named = (entries: Entry[], match: (name: string) => boolean) =>
  entries.filter(v => match(nameOf(v))).map(v => [nameOf(v), v] as const);

const startOf = (entry: Entry) => ({
  domain: domainOf(entry, where),
  start: seedStartOf(messageOf(entry, where), where),
  signature: hex(entry, "signature", where),
});

describe("the player-start/v2 vectors", () => {
  it("are signed by the action key", () => {
    expect(actionKey.address).toBe(signer);
  });

  it("cover a typed seed of 0, 1 and 64 bytes", () => {
    expect(positive.map(v => nameOf(v))).toEqual([
      "typed-0-bytes",
      "typed-1-byte",
      "typed-64-bytes",
    ]);
  });

  it.each(positive.map(v => [nameOf(v), v] as const))(
    "%s: reproduces the hashes and the exact signature",
    (_, entry) => {
      const { domain, start, signature } = startOf(entry);
      const digest = playerSeedStartDigest(domain, start);
      expect(domainSeparator(domain)).toBe(
        hex(entry, "domainSeparator", where),
      );
      expect(hashPlayerSeedStart(start)).toBe(hex(entry, "structHash", where));
      expect(digest).toBe(hex(entry, "digest", where));
      expect(signPlayerSeedStart(domain, start, actionKey.sign)).toEqual({
        startHash: digest,
        signature,
      });
      expect(recoverPlayerSeedStart(domain, start, signature)).toBe(signer);
      expect(verifyPlayerSeedStart(domain, start, signature, signer)).toBe(
        true,
      );
    },
  );

  it.each(positive.map(v => [nameOf(v), v] as const))(
    "%s: names a commitment of the engine's, with the player's seed hash",
    (_, entry) => {
      const { domain, start } = startOf(entry);
      const commitmentEntry = record(at(entry, "commitment", where), where);
      const commitment = commitmentOf(messageOf(commitmentEntry, where), where);
      const digest = roundCommitmentDigest(domain, commitment);
      expect(digest).toBe(hex(commitmentEntry, "digest", where));
      expect(start.commitment).toBe(digest);
      expect(
        verifyRoundCommitment(
          domain,
          commitment,
          hex(commitmentEntry, "signature", where),
          hex(commitmentFile, "signer", "round-commitment/v1"),
        ),
      ).toBe(true);
      expect(hashPlayerSeed(mixPlayerSeed(start.fresh, start.typed))).toBe(
        commitment.playerSeedHash,
      );
    },
  );

  // Signed under another domain: it verifies there, never under the
  // registry's own.
  it.each(named(negative, name => name.startsWith("wrong-domain")))(
    "%s",
    (_, entry) => {
      const { domain, start, signature } = startOf(entry);
      const correct = domainOf(must(positive[0], "positive"), where);
      expect(playerSeedStartDigest(correct, start)).toBe(
        hex(entry, "correctDigest", where),
      );
      expect(verifyPlayerSeedStart(domain, start, signature, signer)).toBe(
        true,
      );
      expect(verifyPlayerSeedStart(correct, start, signature, signer)).toBe(
        false,
      );
    },
  );

  it.each(named(negative, name => name === "wrong-signer-runtime-key"))(
    "%s",
    (_, entry) => {
      const { domain, start, signature } = startOf(entry);
      expect(recoverPlayerSeedStart(domain, start, signature)).toBe(
        hex(entry, "signedBy", where),
      );
      expect(verifyPlayerSeedStart(domain, start, signature, signer)).toBe(
        false,
      );
    },
  );

  it.each(named(negative, name => name === "typed-65-bytes"))(
    "%s is refused, never signed",
    (_, entry) => {
      const { domain, start } = startOf(entry);
      expect(codeOf(() => hashPlayerSeedStart(start))).toBe("invalid-input");
      expect(codeOf(() => playerSeedStartDigest(domain, start))).toBe(
        "invalid-input",
      );
      expect(
        codeOf(() => signPlayerSeedStart(domain, start, actionKey.sign)),
      ).toBe("invalid-input");
    },
  );

  it.each(named(negative, name => name === "seed-mismatch"))(
    "%s: the parts hash to another seed hash than the commitment's",
    (_, entry) => {
      const { start } = startOf(entry);
      const parts = hashPlayerSeed(mixPlayerSeed(start.fresh, start.typed));
      expect(parts).toBe(hex(entry, "playerSeedHashOfParts", where));
      expect(parts).not.toBe(hex(entry, "committedPlayerSeedHash", where));
    },
  );

  it.each(named(negative, name => name === "another-rounds-commitment"))(
    "%s: its digest is not the stored one",
    (_, entry) => {
      const { domain, start } = startOf(entry);
      const other = record(at(entry, "namedCommitment", where), where);
      const digest = roundCommitmentDigest(
        domain,
        commitmentOf(messageOf(other, where), where),
      );
      expect(digest).toBe(hex(other, "digest", where));
      expect(digest).not.toBe(hex(entry, "storedCommitmentDigest", where));
      expect(start.commitment).toBe(digest);
    },
  );
});
