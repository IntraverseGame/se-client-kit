// VT-11, check 8 of a book round end to end through `verifyBookRound`
// (V-19): the table's commitment and the drawn row recomputed from
// `book.table` and `reveal.seed`, over the page-written glue fixtures of
// `fixtures/book-table-body.ts` (each half the page computes there is pinned
// against the vendored sets by `weighted-draw.test.ts` and
// `table-commitment.test.ts`).

import { describe, expect, it } from "vitest";

import { checkDraw, DRAW_NOT_CHECKED } from "./book-draw-check.ts";
import { bookBody } from "./fixtures/book-body.ts";
import { changed, checkOf, type Json, run } from "./fixtures/book-run.ts";
import { fixtureA, fixtureB, fixtureC } from "./fixtures/book-table-body.ts";
import { evidenceOfBody } from "./fixtures/rounds.ts";
import { asRecord } from "./fixtures/verify-body.ts";
import { BLOCK } from "./kernel-words.ts";

const book = (body: Json): Json => asRecord(body["book"]);
const rowsOf = (body: Json): Json[] =>
  (book(body)["table"] as Json[]).map(row => row);

describe.each([
  ["A (vendored draw)", fixtureA],
  ["B (vendored commitments)", fixtureB],
])("check 8 over fixture %s", (_name, make) => {
  it("matches: the drawn row and the table's commitments are recomputed", async () => {
    const check = checkOf(await run(await make()), 8);
    expect(check.status).toBe("matches");
    expect(check.comparisons.map(c => c.name)).toEqual([
      "drawn row index",
      "drawn row multiplierMilli",
      "merkleRoot",
      "entryCount",
      "totalWeight",
      "status",
      "payout",
    ]);
    expect(check.comparisons.every(c => c.labels === undefined)).toBe(true);
  });

  it("a drawn row that is not the redraw fails, naming both rows", async () => {
    const body = await make();
    const drawn = asRecord(book(body)["drawn"]);
    // Both tables have at least 4 rows: the next row is another one.
    const other = (Number(drawn["index"]) + 1) % 4;
    drawn["index"] = other;
    // The API's own redraw agrees with its record: only the page's redraw differs.
    asRecord(asRecord(body["recomputed"])["draw"])["index"] = other;
    const report = await run(body);
    const check = checkOf(report, 8);
    expect(check.status).toBe("mismatch");
    expect(check.comparisons[0]).toMatchObject({
      name: "drawn row index",
      matches: false,
      evidence: String(other),
    });
    expect(check.comparisons[0]?.recomputed).not.toBe(String(other));
    expect(report.verdict).toMatchObject({ kind: "mismatch" });
  });

  it("another multiplier of the drawn row fails", async () => {
    const body = await make();
    asRecord(book(body)["drawn"])["multiplierMilli"] = "777770";
    asRecord(asRecord(body["recomputed"])["draw"])["multiplierMilli"] =
      "777770";
    const check = checkOf(await run(body), 8);
    expect(check.status).toBe("mismatch");
    expect(
      check.comparisons.find(c => c.name === "drawn row multiplierMilli")
        ?.matches,
    ).toBe(false);
  });

  it.each([
    ["merkleRoot", `0x${"11".repeat(32)}`],
    ["entryCount", 99],
    ["totalWeight", "123456789"],
  ])("a %s that is not the table's fails", async (name, value) => {
    const body = await make();
    book(body)[name] = value;
    const check = checkOf(await run(body), 8);
    expect(check.status).toBe("mismatch");
    expect(check.comparisons.filter(c => !c.matches).map(c => c.name)).toEqual([
      name,
    ]);
  });

  it("a row whose multiplierMilli is not a multiple of 10 fails the commitment", async () => {
    const body = await make();
    (rowsOf(body)[0] as Json)["multiplierMilli"] = "5";
    const check = checkOf(await run(body), 8);
    expect(check.status).toBe("mismatch");
    expect(check.note).toContain("multiplier-not-hundredths");
    expect(check.comparisons[0]).toMatchObject({
      name: "merkleRoot",
      recomputed: undefined,
      matches: false,
    });
  });

  it.each([
    "reveal.seed",
    "book.merkleRoot",
    "book.entryCount",
    "book.totalWeight",
    "book.drawn",
  ])("a body without %s says the value is missing", async path => {
    const body = await make();
    const [parent, key] = path.split(".") as [string, string];
    Reflect.deleteProperty(asRecord(body[parent]), key);
    const check = checkOf(await run(body), 8);
    expect(check.status).toBe("mismatch");
    expect(check.note).toBe("A value it needs is missing.");
    expect(check.comparisons.filter(c => !c.matches).map(c => c.name)).toEqual([
      path,
    ]);
  });

  it("a table of no rows is refused as a mismatch of the commitment", async () => {
    const body = await make();
    book(body)["table"] = [];
    const check = checkOf(await run(body), 8);
    expect(check.status).toBe("mismatch");
    expect(check.note).toContain("table-empty");
  });

  it("without a table, is not checked and says why", async () => {
    const body = await make();
    Reflect.deleteProperty(book(body), "table");
    const check = checkOf(await run(body), 8);
    expect(check.status).toBe("not-checked");
    expect(check.note).toContain(DRAW_NOT_CHECKED);
    expect(check.comparisons).toEqual([]);
  });

  it("an API redraw that differs fails the check even when the page's redraw matches", async () => {
    const body = await make();
    asRecord(asRecord(body["recomputed"])["draw"])["multiplierMilli"] = "1";
    const check = checkOf(await run(body), 8);
    expect(check.status).toBe("mismatch");
    const api = check.comparisons.filter(c => c.labels !== undefined);
    expect(api.map(c => c.name)).toEqual([
      "recomputed.draw row index",
      "recomputed.draw row multiplierMilli",
    ]);
    expect(check.comparisons.filter(c => !c.matches).map(c => c.name)).toEqual([
      "recomputed.draw row multiplierMilli",
    ]);
  });

  it("the API's agreeing redraw is a note and adds no comparison", async () => {
    const check = checkOf(await run(await make()), 8);
    expect(check.note).toContain("recorded and redrawn rows agree");
    expect(check.comparisons).toHaveLength(7);
  });

  it("ignores recomputed.draw when it is absent", async () => {
    const body = await make();
    Reflect.deleteProperty(asRecord(body["recomputed"]), "draw");
    const check = checkOf(await run(body), 8);
    expect(check.status).toBe("matches");
    expect(check.note).not.toContain("recorded and redrawn rows agree");
  });

  it("a round of an unknown kernel version is not recomputed", async () => {
    const body = await make();
    asRecord(body["kernel"])["version"] = 2;
    expect(checkOf(await run(body), 8).status).toBe("not-checked");
  });

  it("a canceled round drew no row: check 8 does not apply", async () => {
    const body = await make();
    body["status"] = "canceled";
    Reflect.deleteProperty(body, "payout");
    Reflect.deleteProperty(asRecord(body["book"]), "drawn");
    Reflect.deleteProperty(body, "recomputed");
    expect(checkOf(await run(body), 8).status).toBe("not-applicable");
  });

  it("check 7 fails on the fixture's vector seed, so the verdict is V-7 for it alone, not check 8", async () => {
    const report = await run(await make());
    // Check 7 fails on the fixtures' vector seed: the verdict is V-7 for it, and
    // check 8 is not among the failed checks.
    expect(report.verdict).toEqual({ kind: "mismatch", failed: [7] });
  });
});

describe("a round whose check 8 recomputes to a match (fixture C)", () => {
  it("passes checks 5 to 8 and reaches V-6 with its payout and label compared", async () => {
    const report = await run(await fixtureC());
    expect(
      [5, 6, 7, 8].map(id => checkOf(report, id as 5 | 6 | 7 | 8).status),
    ).toEqual(["matches", "not-checked", "matches", "matches"]);
    expect(report.verdict).toEqual({ kind: "matches", unrun: [6] });
  });

  it("without the table, check 8 is not checked and the round stays at V-8's book reason", async () => {
    const body = await fixtureC();
    Reflect.deleteProperty(book(body), "table");
    const report = await run(body);
    expect(report.verdict).toEqual({
      kind: "not-recomputable",
      reason: "book-payout",
    });
  });
});

describe("check 8 over the won book round with its own seed", () => {
  it("fails when the table does not draw the drawn row, naming check 8 only", async () => {
    // Its seed passes check 7; the made-up table's commitments do not match
    // the rows (V-8 would be reached only if check 8 recomputed them).
    const body = await changed(b => {
      const base = asRecord(b["book"]);
      base["table"] = [
        { id: "1", weight: "1", multiplierMilli: "0" },
        { id: "2", weight: "1", multiplierMilli: "2000" },
      ];
    });
    const report = await run(body);
    expect(report.verdict).toEqual({ kind: "mismatch", failed: [8] });
  });
});

describe("check 8 is paced and abortable", () => {
  it("rejects with an AbortError for a table past one block when the signal aborted", async () => {
    const evidence = await evidenceOfBody(await bookBody());
    const row = { id: "1", weight: "1", multiplierMilli: "10" };
    const controller = new AbortController();
    controller.abort();
    await expect(
      checkDraw(
        evidence,
        {
          mode: "m",
          packageHash: "p",
          seed: `0x${"ab".repeat(32)}`,
          cost: "1",
          drawn: { index: 0n, multiplierMilli: "10" },
          merkleRoot: `0x${"00".repeat(32)}`,
          entryCount: BigInt(BLOCK + 1),
          totalWeight: BigInt(BLOCK + 1),
          table: Array.from({ length: BLOCK + 1 }, () => row),
        },
        controller.signal,
      ),
    ).rejects.toMatchObject({ name: "AbortError" });
  });
});
