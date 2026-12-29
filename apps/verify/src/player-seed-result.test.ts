// VT-23: a `player-seed` round's checks 17 and 18: the result, and a refused or cancelled round (V-38).

import { hashRoundSeed } from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import { noRecords } from "./fixtures/batched-records.ts";
import { HASH } from "./fixtures/player-seed-case.ts";
import {
  seededBookBody,
  seededConfigBody,
} from "./fixtures/player-seed-round.ts";
import {
  type Json,
  rec,
  seeded,
  startsOf,
  run,
  check,
  failing,
  book,
} from "./fixtures/player-seed-run.ts";
import { bytesFromHash } from "./hex.ts";
import { type Kernel, kernelFor } from "./kernels.ts";

describe("check 17, the result of a drawn round", () => {
  it("fails a table that is not the committed one", async () => {
    const report = await run(
      await seededBookBody(b => {
        const rows = [...(rec(b["book"])["table"] as Json[])];
        rows[0] = { ...rows[0], weight: "680001" };
        rec(b["book"])["table"] = rows;
      }),
    );
    expect(check(report, 17).status).toBe("mismatch");
    expect(failing(report, 17)).toContain("totalWeight");
  });

  it("fails a payout other than the row's", async () => {
    const report = await run(
      await seededBookBody(b => {
        rec(b["payout"])["amount"] = "1";
      }),
    );
    // The result hash binds the payout, so it differs with it.
    expect(failing(report, 17)).toEqual(["payout", "book.resultHash"]);
  });

  it("fails a result hash that is not the one the accepted start gives", async () => {
    const report = await run(
      await seededBookBody(b => {
        rec(b["book"])["resultHash"] = HASH("12");
      }),
    );
    expect(failing(report, 17)).toEqual(["book.resultHash"]);
  });

  it("is not run for a round with no accepted start", async () => {
    const report = await run(
      await seededBookBody(b => {
        seeded(b)["starts"] = [];
      }),
    );
    expect(check(report, 17).note).toMatch(/accepted no start/u);
  });
});

const original18 = async () => {
  const body = await seededBookBody();
  return rec(body["payout"])["amount"] as string;
};

describe("check 18, a refused or voided drawn round", () => {
  it.each([
    [
      "refused",
      (b: Json) => {
        b["status"] = "idle";
        b["rejectCode"] = "REFUSED";
      },
    ],
    [
      "voided",
      (b: Json) => {
        b["status"] = "idle";
        b["voidReason"] = "STAFF_CANCELLED";
      },
    ],
  ])(
    "shows what a %s round would have paid, from s and the player's seed",
    async (_, edit) => {
      const paid = await original18();
      const report = await run(
        await seededBookBody(b => {
          edit(b);
          delete b["payout"];
          delete rec(b["book"])["drawn"];
          rec(b["recomputed"])["kind"] = "none";
          delete rec(b["recomputed"])["draw"];
        }),
      );
      const shown = check(report, 18);
      expect(shown.status).toBe("matches");
      expect(
        shown.details?.find(d => d.label === "would have paid")?.value,
      ).toBe(`${Number(paid) / 1e6} USD`);
      expect(shown.comparisons).toEqual([]);
      // Nothing is failed: a refusal and a void are the engine's alone.
      expect(report.verdict.kind).not.toBe("mismatch");
    },
  );

  it("uses the player's start that rebuilds the committed hash when none was accepted", async () => {
    const body = await seededBookBody(b => {
      b["status"] = "idle";
      b["rejectCode"] = "REFUSED";
      delete b["payout"];
      delete rec(b["book"])["drawn"];
      rec(b["recomputed"])["kind"] = "none";
      delete rec(b["recomputed"])["draw"];
      const [first] = startsOf(b);
      seeded(b)["starts"] = [
        {
          start: first?.["start"],
          receipt: book().receiptWith(
            2,
            Number(book().commitment["startDeadline"]) + 1,
          ),
        },
      ];
    });
    const shown = check(await run(body), 18);
    expect(shown.details?.some(d => d.label === "would have paid")).toBe(true);
  });

  it("does not apply to a round that ran, nor to a config round", async () => {
    expect(check(await run(await seededBookBody()), 18).status).toBe(
      "not-applicable",
    );
    expect(check(await run(seededConfigBody()), 18).status).toBe(
      "not-applicable",
    );
  });
});

describe("a config round's result (check 17, V-12a)", () => {
  it("recomputes the seed, the losing option, the status and the payout", async () => {
    const report = await run(seededConfigBody());
    expect(check(report, 17).status).toBe("matches");
    expect(check(report, 17).comparisons.map(c => c.name)).toEqual([
      "seed",
      "step 1 losers",
      "status",
      "bet amount",
      "bet currency",
      "payout",
      "seed (reveal.seed)",
      "seedHash",
    ]);
    const seed = check(report, 17).details?.find(
      d => d.label === "seed",
    )?.value;
    expect(hashRoundSeed(seed as `0x${string}`)).toBe(
      report.evidence.fairnessProof?.seedHash,
    );
  });

  it("fails a status the losing option does not give, and a seed hash that is not the seed's", async () => {
    const wrongPick = await run(
      seededConfigBody(b => {
        const step = (rec(b["recomputed"])["steps"] as Json[])[0] as Json;
        step["option"] = 1 - Number(step["option"]);
      }),
    );
    // A pick that survives pays, so the recorded payout of 0 differs too.
    expect(failing(wrongPick, 17)).toEqual(["status", "payout"]);
    const wrongHash = await run(
      seededConfigBody(b => {
        b["seedHash"] = HASH("12");
      }),
    );
    expect(failing(wrongHash, 17)).toEqual(["seedHash"]);
  });

  it("authorizes the bet by the commitment, never by the body", async () => {
    const report = await run(
      seededConfigBody(b => {
        rec(b["bet"])["amount"] = "1";
      }),
    );
    expect(failing(report, 17)).toEqual(expect.arrayContaining(["bet amount"]));
  });

  it("derives the rows after the played path, the whole board", async () => {
    const terms = {
      nodes: [
        { options: 3, losers: 1, next: [1] },
        { options: 2, losers: 1, next: [2] },
        { options: 4, losers: 2, next: [] },
      ],
      houseEdgeWad: "20000000000000000",
      maxMultiplierMilli: 1_000_000,
    };
    const body = seededConfigBody(b => {
      rec(b["game"])["terms"] = terms;
      const step = (rec(b["recomputed"])["steps"] as Json[])[0] as Json;
      step["losers"] = [];
    });
    const report = await run(body);
    const rows = (
      check(report, 17).details as readonly { label: string }[]
    ).filter(d => d.label.startsWith("board row"));
    const seed = bytesFromHash(rec(body["reveal"])["seed"] as string);
    const derived = (kernelFor(1) as Kernel)
      .stepsDerive(seed as Uint8Array, [
        { n: 3, k: 1 },
        { n: 2, k: 1 },
        { n: 4, k: 2 },
      ])
      .slice(1);
    expect(rows).toEqual(
      derived.map((row, i) => ({
        label: `board row ${String(i + 2)} (not played), losers`,
        value: row.losers.join(", "),
      })),
    );
  });
});

describe("check 12 of a config round, over its opening record", () => {
  it("compares the record's words with the commitment, including the action key and the target", async () => {
    const report = await run(seededConfigBody());
    expect(check(report, 12).status).toBe("matches");
    const names = check(report, 12).comparisons.map(c => c.name);
    expect(names).toEqual(
      expect.arrayContaining([
        "record actionKey",
        "record randomnessTarget (playerSeedHash)",
        "record termsHash",
      ]),
    );
  });

  it("fails a record whose randomness target is not the player's seed hash", async () => {
    const report = await run(
      seededConfigBody(b => {
        const record = String(seeded(b)["openingRecord"]);
        const at = 2 + 8 * 64;
        seeded(b)["openingRecord"] =
          `${record.slice(0, at)}${"ab".repeat(32)}${record.slice(at + 64)}`;
      }),
    );
    expect(failing(report, 12)).toEqual([
      "record randomnessTarget (playerSeedHash)",
    ]);
  });

  it("is not recomputable without signed actions: check 10 is the path's anchor", async () => {
    const report = await run(seededConfigBody());
    expect(check(report, 10).status).toBe("not-checked");
    expect(report.verdict).toEqual({
      kind: "not-recomputable",
      reason: "actions-not-checked",
    });
  });
});

const withRecordsSeedHash = (seedHash: string) =>
  run(
    seededConfigBody(b => {
      seeded(b)["records"] = { ...noRecords("batched"), seedHash };
    }),
  );

describe("the served records' seed hash (V-47)", () => {
  it("is compared with the hash of the recomputed seed, under its own name", async () => {
    const served = seededConfigBody()["seedHash"];
    expect(failing(await withRecordsSeedHash(String(served)), 17)).toEqual([]);
    expect(failing(await withRecordsSeedHash(HASH("12")), 17)).toEqual([
      "records.seedHash",
    ]);
  });
});
