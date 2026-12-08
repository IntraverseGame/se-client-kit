// The backend's `round-commitment/v1` vectors (W-84; T-62), replayed byte for
// byte: the type and its hash, the domain separator, the struct hash, the
// digest, the signature by the runtime key; and every negative case refused as
// it says, including the kit's own refusals.

import { describe, expect, it } from "vitest";

import { encodeType, typeHash } from "./eip712.ts";
import { START_RUNTIME_KEY, scriptedRandom } from "./fixtures/keys.ts";
import {
  commitmentFile,
  commitmentOf,
  domainOf,
  list,
  messageOf,
  must,
} from "./fixtures/seeded-vectors.ts";
import { hex, text } from "./fixtures/vectors.ts";
import { domainSeparator } from "./messages.ts";
import {
  checkRoundCommitment,
  type CommitmentExpectation,
  type RoundCommitment,
  roundCommitmentDigest,
  verifyRoundCommitment,
} from "./seeded-start.ts";
import { recoverAddress } from "./signature.ts";
import { createSigner } from "./signer.ts";
import { ROUND_COMMITMENT } from "./types.ts";

const where = "round-commitment/v1";
const signer = hex(commitmentFile, "signer", where);
const runtime = createSigner({ random: scriptedRandom(START_RUNTIME_KEY) });
const positive = list(commitmentFile, "positive", where);
const negative = list(commitmentFile, "negative", where);
const nameOf = (entry: Record<string, unknown>): string =>
  text(entry, "name", where);
const negatives = (match: (name: string) => boolean) =>
  negative.filter(v => match(nameOf(v))).map(v => [nameOf(v), v] as const);

// What a player who asked for exactly this commitment expects.
const expectationOf = (c: RoundCommitment): CommitmentExpectation => ({
  signer,
  round: c.round,
  stake: c.stake,
  currency: c.currency,
  gameId: c.gameId,
  gameVersion: c.gameVersion,
  actionKey: c.actionKey,
  playerSeedHash: c.playerSeedHash,
});

const readEntry = (entry: Record<string, unknown>) => {
  const domain = domainOf(entry, where);
  const commitment = commitmentOf(messageOf(entry, where), where);
  return {
    domain,
    commitment,
    signature: hex(entry, "signature", where),
    expected: expectationOf(commitment),
  };
};

describe("the round-commitment/v1 vectors", () => {
  it("reproduce the type and its hash", () => {
    expect(encodeType(ROUND_COMMITMENT)).toBe(
      text(commitmentFile, "encodeType", where),
    );
    expect(typeHash(ROUND_COMMITMENT)).toBe(
      hex(commitmentFile, "typeHash", where),
    );
  });

  it("are signed by the runtime key", () => {
    expect(runtime.address).toBe(signer);
  });

  it.each(positive.map(v => [nameOf(v), v] as const))(
    "%s: reproduces the hashes, verifies, and passes every check",
    (_, entry) => {
      const { domain, commitment, signature, expected } = readEntry(entry);
      const digest = roundCommitmentDigest(domain, commitment);
      expect(domainSeparator(domain)).toBe(
        hex(entry, "domainSeparator", where),
      );
      expect(digest).toBe(hex(entry, "digest", where));
      expect(runtime.sign(digest)).toBe(signature);
      expect(recoverAddress(digest, signature)).toBe(signer);
      expect(verifyRoundCommitment(domain, commitment, signature, signer)).toBe(
        true,
      );
      expect(
        checkRoundCommitment(domain, commitment, signature, expected),
      ).toBeUndefined();
    },
  );

  // Signed under another domain: it recovers there, never under the
  // registry's own (the positive case of the same kind).
  it.each(negatives(name => name.includes("wrong-domain")))(
    "%s",
    (name, entry) => {
      const { domain, commitment, signature, expected } = readEntry(entry);
      const own = must(
        positive.find(v => name.startsWith(nameOf(v))),
        "positive of the kind",
      );
      const correct = domainOf(own, where);
      expect(roundCommitmentDigest(correct, commitment)).toBe(
        hex(entry, "correctDigest", where),
      );
      expect(verifyRoundCommitment(domain, commitment, signature, signer)).toBe(
        true,
      );
      expect(
        verifyRoundCommitment(correct, commitment, signature, signer),
      ).toBe(false);
      expect(
        checkRoundCommitment(correct, commitment, signature, expected),
      ).toBe("signature");
    },
  );

  it.each(negatives(name => name.includes("wrong-signer")))(
    "%s",
    (_, entry) => {
      const { domain, commitment, signature, expected } = readEntry(entry);
      expect(
        recoverAddress(roundCommitmentDigest(domain, commitment), signature),
      ).toBe(hex(entry, "signedBy", where));
      expect(
        checkRoundCommitment(domain, commitment, signature, expected),
      ).toBe("signature");
    },
  );

  // Validly signed: only the kit's own rule refuses it.
  it.each(negatives(name => name === "secret-hash-equals-player-seed-hash"))(
    "%s",
    (_, entry) => {
      const { domain, commitment, signature, expected } = readEntry(entry);
      expect(verifyRoundCommitment(domain, commitment, signature, signer)).toBe(
        true,
      );
      expect(
        checkRoundCommitment(domain, commitment, signature, expected),
      ).toBe("secret-hash-equals-player-seed-hash");
    },
  );

  it.each([
    ["stake-differs-from-bet", "stake"],
    ["game-version-differs-from-bet", "game-version"],
  ] as const)("%s is refused as %s", (name, reason) => {
    const entry = must(
      negative.find(v => nameOf(v) === name),
      name,
    );
    const { domain, commitment, signature, expected } = readEntry(entry);
    const bet = messageOf({ message: entry["bet"] }, where);
    const asked = {
      ...expected,
      stake: text(bet, "stake", where),
      gameVersion: Number(bet["gameVersion"]),
    };
    expect(verifyRoundCommitment(domain, commitment, signature, signer)).toBe(
      true,
    );
    expect(checkRoundCommitment(domain, commitment, signature, asked)).toBe(
      reason,
    );
  });

  it("refuses each field that differs from what was asked, one at a time", () => {
    const { domain, commitment, signature, expected } = readEntry(
      must(positive[0], "positive"),
    );
    const other = `0x${"ab".repeat(32)}` as const;
    const cases = [
      ["round", { round: other }],
      ["currency", { currency: other }],
      ["game-id", { gameId: commitment.gameId + 1 }],
      ["action-key", { actionKey: `0x${"cd".repeat(20)}` }],
      ["player-seed-hash", { playerSeedHash: other }],
      ["terms-hash", { termsHash: other }],
    ] as const;
    expect(
      cases.map(([, change]) =>
        checkRoundCommitment(domain, commitment, signature, {
          ...expected,
          ...change,
        }),
      ),
    ).toEqual(cases.map(([reason]) => reason));
  });
});
