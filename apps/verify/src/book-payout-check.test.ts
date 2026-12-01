// VT-11, check 8's payout and won or lost label (specs/verify-page.md, V-19,
// OQ-B12, #291) end to end through `verifyBookRound`, over page-written glue
// bodies whose table, seed, label, and payout the page's own kernel code gives
// (the vendored `book-draw` payouts are replayed by `weighted-draw.test.ts`).

import { describe, expect, it } from "vitest";

import { settle } from "./book-fairness.ts";
import { checkOf, type Json, run } from "./fixtures/book-run.ts";
import { fixtureC } from "./fixtures/book-table-body.ts";
import { field, vectorsOf } from "./fixtures/kernel-vectors.ts";
import { asRecord } from "./fixtures/verify-body.ts";
import { type Kernel, kernelFor } from "./kernels.ts";

const book = (body: Json): Json => asRecord(body["book"]);

const ONE_ROW = (milli: bigint) => [{ id: 1n, weight: 1n, milli }];

const check8 = async (body: Json) => checkOf(await run(body), 8);
const failed = (check: Awaited<ReturnType<typeof check8>>) =>
  check.comparisons.filter(c => !c.matches).map(c => c.name);

describe("check 8's payout and won or lost label (#291)", () => {
  it("a payout one base unit off fails, naming the payout", async () => {
    const body = await fixtureC(ONE_ROW(2000n));
    asRecord(body["payout"])["amount"] = "201";
    const report = await run(body);
    expect(failed(checkOf(report, 8))).toEqual(["payout"]);
    expect(report.verdict).toEqual({ kind: "mismatch", failed: [8] });
  });

  it("a won label at multiplier 0 fails", async () => {
    const body = await fixtureC(ONE_ROW(0n));
    body["status"] = "won";
    expect(failed(await check8(body))).toEqual(["status"]);
  });

  it("a lost label at a multiplier above 0 fails", async () => {
    const body = await fixtureC(ONE_ROW(10n));
    body["status"] = "lost";
    expect(failed(await check8(body))).toEqual(["status"]);
  });

  it("a lost round at multiplier 0 pays 0 and matches", async () => {
    const check = await check8(await fixtureC(ONE_ROW(0n)));
    expect(check.status).toBe("matches");
  });

  it("a won round whose payout floors to 0 matches (multiplier 10, base bet 50)", async () => {
    const body = await fixtureC(ONE_ROW(10n));
    asRecord(body["bet"])["amount"] = "50";
    asRecord(body["payout"])["amount"] = "0";
    const check = await check8(body);
    expect(body["status"]).toBe("won");
    expect(check.status).toBe("matches");
  });

  it("a payout of 0 on a won round at multiplier above 0 and a big base bet fails", async () => {
    const body = await fixtureC(ONE_ROW(10n));
    asRecord(body["payout"])["amount"] = "0";
    expect(failed(await check8(body))).toEqual(["payout"]);
  });

  it("the base bet is the bet over a whole-number cost", async () => {
    const body = await fixtureC(ONE_ROW(2000n));
    book(body)["cost"] = "100";
    asRecord(body["bet"])["amount"] = "10000";
    asRecord(body["payout"])["amount"] = "200";
    expect((await check8(body)).status).toBe("matches");
  });

  it("the base bet is the bet over a fractional cost", async () => {
    const body = await fixtureC(ONE_ROW(2000n));
    book(body)["cost"] = "1/5";
    asRecord(body["payout"])["amount"] = "1000";
    expect((await check8(body)).status).toBe("matches");
  });

  it("a bet that is not a whole number of base bets is refused, a mismatch", async () => {
    const body = await fixtureC(ONE_ROW(2000n));
    book(body)["cost"] = "3";
    const check = await check8(body);
    expect(check.status).toBe("mismatch");
    expect(check.note).toContain("whole number of the mode's base bets");
    expect(failed(check)).toEqual(["payout"]);
  });

  it("a bet beyond 2^64 is read as bigint", async () => {
    const bet = 1n << 70n;
    const body = await fixtureC(ONE_ROW(2000n));
    asRecord(body["bet"])["amount"] = bet.toString();
    asRecord(body["payout"])["amount"] = (bet * 2n).toString();
    expect((await check8(body)).status).toBe("matches");
    asRecord(body["payout"])["amount"] = (bet * 2n + 1n).toString();
    expect(failed(await check8(body))).toEqual(["payout"]);
  });

  it("a base bet above 2^128 - 1 and a payout above it are refused", async () => {
    const body = await fixtureC(ONE_ROW(2000n));
    asRecord(body["bet"])["amount"] = (1n << 128n).toString();
    expect((await check8(body)).note).toContain("2^128 - 1");
    asRecord(body["bet"])["amount"] = ((1n << 128n) - 1n).toString();
    const check = await check8(body);
    expect(check.status).toBe("mismatch");
    expect(check.note).toContain("payout must be at most 2^128 - 1");
  });

  it("a body without payout says the value is missing", async () => {
    const body = await fixtureC();
    Reflect.deleteProperty(body, "payout");
    const check = await check8(body);
    expect(check.status).toBe("mismatch");
    expect(check.note).toBe("A value it needs is missing.");
  });

  it("a body without book.cost says the value is missing", async () => {
    const body = await fixtureC();
    Reflect.deleteProperty(book(body), "cost");
    const check = await check8(body);
    expect(check.status).toBe("mismatch");
    expect(check.note).toBe("A value it needs is missing.");
  });

  it("says the payout is the game's full payout, never the credit", async () => {
    expect((await check8(await fixtureC())).note).toContain("full payout");
  });

  // The four vendored payout vectors pin the label rule: the vendored verify
  // document names them for `RoundVerification.status`.
  const LABELS: Record<string, string> = {
    "payout-zero-multiplier": "lost",
    "payout-floor-to-zero": "won",
    "payout-bet-max": "won",
    "payout-multiplier-max": "won",
  };
  const pinned = vectorsOf("book-draw").filter(v =>
    Object.keys(LABELS).some(n => v.id.endsWith(`/${n}`)),
  );

  it("the four vectors are vendored", () => {
    expect(pinned).toHaveLength(4);
  });

  // The page refuses a table row that is not a multiple of 10 milli (check 8's
  // table commitment), so 333 and the maximum reach the label through `settle`.
  it.each(pinned.map(v => [v.id, v]))("the label over %s", (id, v) => {
    const table = asRecord(v.input["table"]);
    const [entry] = table["entries"] as [{ multiplierMilli: string }];
    const kernel = kernelFor(1) as Kernel;
    const bet = {
      value: BigInt(field(v.input, "bet", id)),
      decimals: 0,
      currency: "X",
    };
    const label = LABELS[id.split("/").at(-1) as string] as string;
    const { comparisons } = settle(kernel, BigInt(entry.multiplierMilli), {
      bet,
      cost: "1",
      payout: `${field(v.expected, "payout", id)} X`,
      status: label,
    });
    expect(comparisons.map(c => [c.name, c.matches])).toEqual([
      ["status", true],
      ["payout", true],
    ]);
  });
});
