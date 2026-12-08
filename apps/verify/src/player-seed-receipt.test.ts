// VT-23: a `player-seed` round's checks 15 and 16: the receipt and the secret (V-38).

import { describe, expect, it } from "vitest";

import { HASH } from "./fixtures/player-seed-case.ts";
import { seededBookBody } from "./fixtures/player-seed-round.ts";
import {
  type Json,
  rec,
  seeded,
  startsOf,
  commitmentOf,
  run,
  check,
  failing,
  book,
} from "./fixtures/player-seed-run.ts";

const withReceipts15 = async (receipts: readonly Json[]) =>
  run(
    await seededBookBody(b => {
      const [first] = startsOf(b);
      seeded(b)["starts"] = receipts.map(receipt => ({
        start: first?.["start"],
        receipt,
      }));
    }),
  );
const deadline = Number(book().commitment["startDeadline"]);

describe("check 15, the receipt", () => {
  it("fails a receipt signed by another key than the engine's", async () => {
    const report = await run(
      await seededBookBody(b => {
        rec(startsOf(b)[0]?.["receipt"])["signature"] = rec(
          startsOf(b)[0]?.["start"],
        )["signature"];
      }),
    );
    expect(failing(report, 15)).toEqual(["receipt 1 signature"]);
  });

  it("fails a receipt for another start or another round", async () => {
    const report = await run(
      await seededBookBody(b => {
        rec(startsOf(b)[0]?.["receipt"])["start"] = HASH("12");
      }),
    );
    // The receipt's signature no longer covers what it says.
    expect(failing(report, 15).toSorted()).toEqual([
      "receipt 1 signature",
      "receipt 1 start",
    ]);
  });

  it("judges an accepted receipt against the start deadline", async () => {
    const late = await withReceipts15([book().receiptWith(1, deadline + 1)]);
    expect(failing(late, 15)).toEqual(["receipt 1 accepted in time"]);
    const onTime = await withReceipts15([book().receiptWith(1, deadline)]);
    expect(check(onTime, 15).status).toBe("matches");
  });

  it("judges a late refusal against the commitment's start deadline", async () => {
    const early = await withReceipts15([book().receiptWith(2, deadline)]);
    expect(failing(early, 15)).toEqual(["receipt 1 late"]);
    // A late refusal after the deadline is consistent: no start is accepted.
    const late = await withReceipts15([book().receiptWith(2, deadline + 1)]);
    expect(check(late, 15).status).toBe("matches");
    expect(check(late, 15).details).toEqual([
      expect.objectContaining({
        label: "receipt 1",
        value: expect.stringMatching(/^late, received/u),
      }),
    ]);
  });

  it("fails a seed mismatch receipt for parts that do rebuild the hash", async () => {
    const report = await withReceipts15([book().receiptWith(3, deadline)]);
    expect(failing(report, 15)).toEqual(["receipt 1 seed mismatch"]);
  });

  it("fails an accepted receipt whose standing is not the start's digest", async () => {
    const report = await withReceipts15([
      book().receiptWith(1, deadline, HASH("12")),
    ]);
    expect(failing(report, 15)).toEqual(["receipt 1 standing"]);
  });

  it("fails two accepted starts, and a second start that names no standing start", async () => {
    const two = await withReceipts15([
      book().receiptWith(1, deadline),
      book().receiptWith(1, deadline),
    ]);
    expect(failing(two, 15)).toEqual(["accepted receipts"]);
    const second = await withReceipts15([
      book().receiptWith(4, deadline, HASH("12")),
    ]);
    expect(failing(second, 15)).toEqual(["receipt 1 second start's standing"]);
  });
});

describe("check 16, the secret", () => {
  it("fails a secret whose hash is not the commitment's", async () => {
    const report = await run(
      await seededBookBody(b => {
        rec(b["reveal"])["roundSecret"] = HASH("12");
      }),
    );
    expect(failing(report, 16)).toEqual(["secretHash"]);
    expect(report.verdict).toMatchObject({ kind: "mismatch" });
  });

  it("fails a commitment whose H(s) is its player seed hash", async () => {
    // The player's seed is itself the secret: both hashes are the same word.
    const report = await run(
      await seededBookBody(b => {
        commitmentOf(b)["secretHash"] = commitmentOf(b)["playerSeedHash"];
      }),
    );
    expect(failing(report, 16)).toContain("secretHash");
  });

  it("is not checked before the round's end, and when no secret was published", async () => {
    const waiting = await run(
      await seededBookBody(b => {
        b["status"] = "active";
        delete b["reveal"];
        delete b["payout"];
      }),
    );
    expect(check(waiting, 16).note).toBe(
      "The secret is revealed at the round's end.",
    );
    expect(waiting.verdict).toEqual({
      kind: "not-recomputable",
      reason: "not-ended",
    });
    const none = await run(
      await seededBookBody(b => {
        delete b["reveal"];
      }),
    );
    expect(check(none, 16).note).toBe(
      "The engine published no secret for this round.",
    );
    expect(none.verdict).toEqual({
      kind: "not-recomputable",
      reason: "player-seed-result",
    });
  });
});
