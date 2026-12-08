// What the player-seed messages refuse beyond the vendored vectors: a field
// outside its type is `invalid-input`, never truncated, and a malformed
// signature or signer throws as the v1 verifiers do.

import { describe, expect, it } from "vitest";

import { encodeType, typeHash } from "./eip712.ts";
import { codeOf } from "./fixtures/helpers.ts";
import {
  commitmentFile,
  commitmentOf,
  domainOf,
  list,
  messageOf,
  must,
  startFile,
} from "./fixtures/seeded-vectors.ts";
import { hex, text } from "./fixtures/vectors.ts";
import {
  checkRoundCommitment,
  roundCommitmentDigest,
  verifyRoundCommitment,
} from "./seeded-start.ts";
import { PLAYER_SEED_START } from "./types.ts";

const where = "round-commitment/v1";
const signer = hex(commitmentFile, "signer", where);
const entry = must(list(commitmentFile, "positive", where)[0], "positive");
const domain = domainOf(entry, where);
const commitment = commitmentOf(messageOf(entry, where), where);

describe("a RoundCommitment outside its types", () => {
  it("refuses a field outside its type and a malformed signature", () => {
    expect(
      codeOf(() =>
        roundCommitmentDigest(domain, { ...commitment, stake: 1 as never }),
      ),
    ).toBe("invalid-input");
    expect(
      codeOf(() =>
        roundCommitmentDigest(domain, { ...commitment, gameId: 2 ** 32 }),
      ),
    ).toBe("invalid-input");
    expect(
      codeOf(() => verifyRoundCommitment(domain, commitment, "0x00", signer)),
    ).toBe("invalid-signature-length");
  });
});

describe("the PlayerSeedStart type", () => {
  it("reproduce the type and its hash", () => {
    expect(encodeType(PLAYER_SEED_START)).toBe(
      text(startFile, "encodeType", "player-start/v2"),
    );
    expect(typeHash(PLAYER_SEED_START)).toBe(
      hex(startFile, "typeHash", "player-start/v2"),
    );
  });
});

describe("an expected stake outside its type", () => {
  it.each(["0x10", " 5 ", "-1", "1.5", "", 5, (1n << 128n).toString()])(
    "%s is refused, never coerced",
    stake => {
      const signature = hex(entry, "signature", where);
      expect(
        codeOf(() =>
          checkRoundCommitment(domain, commitment, signature, {
            signer,
            round: commitment.round,
            stake: stake as never,
            currency: commitment.currency,
            gameId: commitment.gameId,
            gameVersion: commitment.gameVersion,
            actionKey: commitment.actionKey,
            playerSeedHash: commitment.playerSeedHash,
          }),
        ),
      ).toBe("invalid-input");
    },
  );
});
