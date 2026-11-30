// Test-only. PAGE-WRITTEN FIXTURES (glue only) for check 8 of a book round
// (specs/verify-page.md, V-19): no vendored vector is a verify API body, so
// each body is the vendored book round with its table, seed, and drawn row
// replaced by a vendored vector's:
//   - fixture A takes the draw from `book-draw/four-row-pick-1` (its seed,
//     rows, and expected row) and the commitments from the page's own
//     `tableCommitment` (the vector has none);
//   - fixture B takes the commitments from
//     `book-table-commitment/reference-base` (its rows and root) and the drawn
//     row from the page's own `weightedDraw` (the vector has no seed).
// Each half the page computes here is pinned against the vendored sets by
// `weighted-draw.test.ts` and `table-commitment.test.ts`. These bodies carry a
// seed that check 7 does not accept (it is the vector's), so only check 8 is
// read.

import { hashFromBytes } from "../hex.ts";
import { tableCommitment } from "../table-commitment.ts";
import { weightedDraw } from "../weighted-draw.ts";
import { bookBody } from "./book-body.ts";
import type { Json } from "./book-run.ts";
import {
  bookTableOf,
  commitmentRowsOf,
  field,
  vectorsOf,
} from "./kernel-vectors.ts";
import { asRecord } from "./verify-body.ts";

type Table = { id: string; weight: string; multiplierMilli: string }[];

const bytes = (hex: string): Uint8Array =>
  Uint8Array.from(hex.match(/../gu) ?? [], pair => Number.parseInt(pair, 16));

/**
 * Sets the body's label and payout to what a drawn multiplier settles with: the
 * bet over `cost` is the base bet (the body's bet at cost 1).
 */
export const settleTo = (body: Json, multiplierMilli: string): void => {
  const milli = BigInt(multiplierMilli);
  const status = milli > 0n ? "won" : "lost";
  body["status"] = status;
  asRecord(body["recomputed"])["kind"] = status;
  asRecord(body["payout"])["amount"] = (
    (BigInt(String(asRecord(body["bet"])["amount"])) * milli) /
    1000n
  ).toString();
};

/** A won book body whose check 8 evidence is `evidence`. */
export const bodyWith = async (evidence: {
  seed: string;
  table: Table;
  drawn: { index: number; multiplierMilli: string };
  merkleRoot: string;
  entryCount: number;
  totalWeight: string;
}): Promise<Json> => {
  const body = await bookBody();
  asRecord(body["reveal"])["seed"] = `0x${evidence.seed}`;
  asRecord(body["recomputed"])["draw"] = { ...evidence.drawn };
  Object.assign(asRecord(body["book"]), {
    table: evidence.table,
    drawn: { ...evidence.drawn },
    merkleRoot: evidence.merkleRoot,
    entryCount: evidence.entryCount,
    totalWeight: evidence.totalWeight,
  });
  settleTo(body, evidence.drawn.multiplierMilli);
  return body;
};

/** Fixture A: the vendored draw, the page's commitments. */
export const fixtureA = async (): Promise<Json> => {
  const vector = vectorsOf("book-draw").find(
    v => v.id === "kernel/public/v1/book-draw/four-row-pick-1",
  );
  if (vector === undefined) throw new TypeError("no such vector");
  const { rows } = bookTableOf(vector);
  const commitment = await tableCommitment(
    rows.map((row, i) => ({
      id: BigInt(i + 1),
      weight: row.weight,
      payoutMultiplier: row.multiplierMilli / 10n,
    })),
  );
  return bodyWith({
    seed: field(vector.input, "seed", vector.id),
    table: rows.map((row, i) => ({
      id: String(i + 1),
      weight: row.weight.toString(),
      multiplierMilli: row.multiplierMilli.toString(),
    })),
    drawn: {
      index: vector.expected["index"] as number,
      multiplierMilli: field(vector.expected, "multiplierMilli", vector.id),
    },
    merkleRoot: hashFromBytes(commitment.merkleRoot),
    entryCount: rows.length,
    totalWeight: commitment.totalWeight.toString(),
  });
};

/** Fixture B: the vendored commitments, the page's draw. */
export const fixtureB = (): Promise<Json> => {
  const vector = vectorsOf("book-table-commitment").find(
    v => v.id === "kernel/public/v1/book-table-commitment/reference-base",
  );
  const seedVector = vectorsOf("weighted-draw")[0];
  if (vector === undefined || seedVector === undefined) {
    throw new TypeError("no such vector");
  }
  const rows = commitmentRowsOf(vector);
  const seed = field(seedVector.input, "seed", seedVector.id);
  const { index } = weightedDraw(
    bytes(seed),
    rows.map(row => row.weight),
  );
  const drawn = rows[Number(index)];
  if (drawn === undefined) throw new TypeError("no drawn row");
  return bodyWith({
    seed,
    table: rows.map(row => ({
      id: row.id.toString(),
      weight: row.weight.toString(),
      multiplierMilli: (row.payoutMultiplier * 10n).toString(),
    })),
    drawn: {
      index: Number(index),
      multiplierMilli: (drawn.payoutMultiplier * 10n).toString(),
    },
    merkleRoot: `0x${field(vector.expected, "merkleRoot", vector.id)}`,
    entryCount: vector.expected["entryCount"] as number,
    totalWeight: field(vector.expected, "totalWeight", vector.id),
  });
};

/**
 * Fixture C: the vendored round with its own seed (checks 5 to 7 pass), and a
 * four-row table whose commitments and drawn row the page's own code computes
 * from that seed. Glue only: it lets a whole round reach its verdict with check
 * 8 recomputed to a match.
 */
const FOUR_ROWS = [
  { id: 1n, weight: 5n, milli: 0n },
  { id: 2n, weight: 3n, milli: 500n },
  { id: 3n, weight: 1n, milli: 2000n },
  { id: 4n, weight: 1n, milli: 10_000n },
];

export const fixtureC = async (rows = FOUR_ROWS): Promise<Json> => {
  const body = await bookBody();
  const seed = String(asRecord(body["reveal"])["seed"]).slice(2);
  const commitment = await tableCommitment(
    rows.map(r => ({
      id: r.id,
      weight: r.weight,
      payoutMultiplier: r.milli / 10n,
    })),
  );
  const { index } = weightedDraw(
    Uint8Array.from(seed.match(/../gu) ?? [], pair =>
      Number.parseInt(pair, 16),
    ),
    rows.map(r => r.weight),
  );
  const drawn = {
    index: Number(index),
    multiplierMilli: (rows[Number(index)]?.milli ?? 0n).toString(),
  };
  asRecord(body["recomputed"])["draw"] = { ...drawn };
  Object.assign(asRecord(body["book"]), {
    table: rows.map(r => ({
      id: r.id.toString(),
      weight: r.weight.toString(),
      multiplierMilli: r.milli.toString(),
    })),
    drawn,
    merkleRoot: hashFromBytes(commitment.merkleRoot),
    entryCount: rows.length,
    totalWeight: commitment.totalWeight.toString(),
  });
  settleTo(body, drawn.multiplierMilli);
  return body;
};
