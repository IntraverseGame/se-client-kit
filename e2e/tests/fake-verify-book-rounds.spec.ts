// RFC-009 amends VT-21: the rounds here are the `block` case (the old
// rule set, answered by the vendored v1 vectors) and run as they did; the
// `player-seed` cases are T-67 to T-69 (t67-*, t68-*, t69-*) and VT-25.
//
// The canned book rounds of the fake verify API (specs/verify-page.md, "The
// e2e fake of the verify API", #156): the vendored `valid/book-lifecycle-won`
// and `-lost` rounds as a book round's `RoundVerification` body, their
// commitment and seed computed from the vector's secret and block value, and a
// tampered copy of each that changes one field; and the signed-start book
// round (V-24, VT-21, verify-signed-start-rounds.ts). No page is loaded (the
// browser rows are verify-page-book.spec.ts and verify-page-signed-start.spec.ts).

import { createHash } from "node:crypto";

import { changedPaths } from "./harness/json-paths.ts";
import { START_ROUND, VECTOR_START } from "./harness/signed-start-round.ts";
import { kernelVector } from "./harness/vectors.ts";
import {
  BOOK_BLOCK_VALUE,
  BOOK_ENDINGS,
  BOOK_ROUND_ID,
  bookEnding,
  bookRound,
  bookRoundWithTable,
  tamperedBookRound,
} from "./harness/verify-book-rounds.ts";
import { expect, test } from "./harness/verify-page.ts";
import {
  signedStartRound,
  type SignedStartTamper,
} from "./harness/verify-signed-start-rounds.ts";

/** SHA-256 of `0x` hex values' bytes, concatenated, as `0x` hex. */
const sha256 = (...values: readonly string[]): string =>
  `0x${createHash("sha256")
    .update(Buffer.concat(values.map(v => Buffer.from(v.slice(2), "hex"))))
    .digest("hex")}`;

test("the one-row table of bookRoundWithTable is the vendored vector's", () => {
  const vector = kernelVector("book-table-commitment", "one-row") as {
    input: { rows: { id: string; weight: string; payoutMultiplier: string }[] };
    expected: { merkleRoot: string; entryCount: number; totalWeight: string };
  };
  const { book } = bookRoundWithTable() as { book: Record<string, unknown> };
  const [row] = vector.input.rows;
  expect(book["table"]).toEqual([
    {
      id: row?.id,
      weight: row?.weight,
      multiplierMilli: String(BigInt(row?.payoutMultiplier ?? "") * 10n),
    },
  ]);
  expect(book["merkleRoot"]).toBe(`0x${vector.expected.merkleRoot}`);
  expect(book["entryCount"]).toBe(vector.expected.entryCount);
  expect(book["totalWeight"]).toBe(vector.expected.totalWeight);
});

test.describe("the canned book rounds (#156)", () => {
  for (const ending of BOOK_ENDINGS) {
    test(`${ending}: the vendored round as a book round's body, its commitment and seed computed`, () => {
      const round = bookRound(ending);
      const vector = bookEnding(ending);
      const reveal = round["reveal"] as Record<string, string>;
      const row = {
        index: vector.drawIndex,
        multiplierMilli: vector.multiplierMilli,
      };
      expect(round).toMatchObject({
        roundId: BOOK_ROUND_ID,
        status: vector.status,
        entropy: { value: BOOK_BLOCK_VALUE },
        book: { mode: vector.mode, drawn: row },
        recomputed: { draw: row },
        payout: vector.payout,
        actions: [],
      });
      // A book round has no signed authorization and no ready evidence (V-18).
      expect(round["commitment"]).toEqual({
        roundSecretHash: sha256(String(reveal["roundSecret"])),
      });
      expect(round).not.toHaveProperty("readyHash");
      expect(round).not.toHaveProperty("seedHash");
      // A book round has no payout terms (V-18).
      expect(round["game"]).not.toHaveProperty("terms");
      expect(reveal["seed"]).toBe(
        sha256(BOOK_BLOCK_VALUE, String(reveal["roundSecret"])),
      );
    });

    test(`${ending}: a tampered copy changes one field`, () => {
      const paths = ([5, 6, 7, 8] as const).map(check =>
        changedPaths(bookRound(ending), tamperedBookRound(ending, check)),
      );
      expect(paths).toEqual([
        ["commitment.roundSecretHash"],
        ["entropy.chainId"],
        ["reveal.seed"],
        ["recomputed.draw.index"],
      ]);
    });
  }

  test("the two endings are one round, won with a payout and lost without", () => {
    const [won, lost] = BOOK_ENDINGS.map(ending => bookEnding(ending));
    expect(won).toMatchObject({ status: "won", multiplierMilli: "2000" });
    expect(won?.payout.amount).toBe("200");
    expect(lost).toMatchObject({ status: "lost", multiplierMilli: "0" });
    expect(lost?.payout.amount).toBe("0");
  });
});

test.describe("the canned signed-start book round (V-24)", () => {
  test("publishes the vector's start, its seed by the book-seed formula, and its signer", () => {
    const body = signedStartRound();
    const start = {
      playerStart: { ...VECTOR_START },
      signature: START_ROUND.signature,
    };
    expect(body["signedStart"]).toEqual(start);
    expect(body["receivedStarts"]).toEqual([start]);
    expect(body["reveal"]).toEqual({
      roundSecret: START_ROUND.roundSecret,
      seed: START_ROUND.seed,
    });
    expect(body["commitment"]).toEqual({
      roundSecretHash: sha256(START_ROUND.roundSecret),
    });
    expect(body["bet"]).toMatchObject({
      amount: VECTOR_START.stake,
      currency: "USD",
    });
    expect(body["book"]).toMatchObject({
      actionKey: START_ROUND.actionKey,
      resultHash: START_ROUND.resultHash,
    });
  });

  test("a tampered copy changes one signed value", () => {
    const tampers: readonly SignedStartTamper[] = ["stake", "signer"];
    expect(
      tampers.map(tamper =>
        changedPaths(signedStartRound(), signedStartRound(tamper)),
      ),
    ).toEqual([
      // The accepted start is also the one start received.
      ["signedStart.playerStart.stake", "receivedStarts.0.playerStart.stake"],
      ["book.actionKey"],
    ]);
  });
});
