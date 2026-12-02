// A signed-start book round's derivations against the vendored sets (V-24):
// `kernel/public/v1/book-seed` replayed through the page's book seed, and the
// `player-start/v1` vector (its start, signature, signer, `startHash`, and the
// draw's `resultHash` over its round, package, row, and payout) through check
// 11, read from a verify API body.

import {
  kernelVectors,
  playerStartVectors,
} from "@intraverse/se-client-contracts/testing";
import { describe, expect, it } from "vitest";

import { bookBody } from "./fixtures/book-body.ts";
import { field, vectorsOf } from "./fixtures/kernel-vectors.ts";
import { evidenceOfBody } from "./fixtures/rounds.ts";
import { startConfig } from "./fixtures/signed-start-round.ts";
import { asRecord } from "./fixtures/verify-body.ts";
import { bytesFromHash, bytesFromHex, hexFromBytes } from "./hex.ts";
import { bookSeedOf } from "./kernel-v1.ts";
import { checkSignedStart } from "./start-signature-check.ts";

const hex = (text: string): Uint8Array =>
  (bytesFromHex(text) ?? bytesFromHash(text)) as Uint8Array;

describe("kernel/public/v1/book-seed", () => {
  const set = vectorsOf("book-seed");

  it("is the set the backend publishes, of two vectors", () => {
    expect(asRecord(kernelVectors.v1["book-seed"])["set"]).toBe(
      "kernel/public/v1/book-seed",
    );
    expect(set).toHaveLength(2);
  });

  it.each(set.map(v => [v.id, v]))("%s: the seed", async (_id, vector) => {
    const input = (key: string) => hex(field(vector.input, key, vector.id));
    const seed = await bookSeedOf(
      input("roundId"),
      input("blockhash"),
      input("secret"),
      input("clientSeed"),
    );
    expect(hexFromBytes(seed)).toBe(field(vector.expected, "seed", vector.id));
  });

  it("refuses a blockhash or a secret that is not 32 bytes", async () => {
    const word = new Uint8Array(32);
    await expect(
      bookSeedOf(word, new Uint8Array(31), word, word),
    ).rejects.toMatchObject({ code: "block-value-length" });
    await expect(
      bookSeedOf(word, word, new Uint8Array(33), word),
    ).rejects.toMatchObject({ code: "secret-length" });
  });
});

describe("the player-start/v1 vector through check 11", () => {
  const vector = asRecord(playerStartVectors.v1["vectors"]);
  const message = asRecord(vector["message"]);
  const text = (key: string): string => String(vector[key]);
  // The vector's registry round id, as the round's UUID.
  const round = String(message["round"]).slice(2, 34);
  const asked = `${round.slice(0, 8)}-${round.slice(8, 12)}-${round.slice(12, 16)}-${round.slice(16, 20)}-${round.slice(20)}`;

  const evidence = async () => {
    const body = await bookBody();
    body["roundId"] = asked;
    body["bet"] = { amount: message["stake"], currency: "USD", decimals: 2 };
    body["payout"] = {
      amount: text("payoutAmount"),
      currency: "USD",
      decimals: 2,
    };
    asRecord(body["game"])["packageHash"] = text("packageHash");
    body["signedStart"] = {
      playerStart: message,
      signature: text("signature"),
    };
    Object.assign(asRecord(body["book"]), {
      actionKey: text("signer").toLowerCase(),
      resultHash: text("resultHash"),
      drawn: { index: Number(text("drawnIndex")), multiplierMilli: "0" },
    });
    return evidenceOfBody(body);
  };

  it("matches the vector's round, currency, stake, signer, and resultHash", async () => {
    const e = await evidence();
    const book = e.book as NonNullable<typeof e.book>;
    const check = checkSignedStart(startConfig, e, book, asked);
    expect(check.comparisons.map(c => [c.name, c.matches])).toEqual([
      ["round", true],
      ["currency", true],
      ["stake", true],
      ["signer", true],
      ["book.resultHash", true],
    ]);
    expect(check.status).toBe("matches");
    expect(check.details).toEqual(
      expect.arrayContaining([
        { label: "startHash", value: text("startHash") },
        { label: "resultHash", value: text("resultHash") },
        { label: "slotSource", value: "2 (the engine's fallback slot)" },
      ]),
    );
  });

  it("gives the vector's seed from its start, the book-seed set's first", async () => {
    const seed = await bookSeedOf(
      hex(String(message["round"])),
      hex(String(message["blockhash"])),
      hex(text("roundSecret")),
      hex(String(message["clientSeed"])),
    );
    expect(`0x${hexFromBytes(seed)}`).toBe(text("seed"));
  });
});
