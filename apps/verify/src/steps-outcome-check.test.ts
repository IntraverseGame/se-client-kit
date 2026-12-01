// VT-19 (specs/verify-page.md, V-12 item 7, #290): check 7's status and payout
// for a round of more than one step over its signed path, through the page's own
// code (`recomputeFairness` and `verdictOf`), over the glue of
// `fixtures/steps-rounds.ts`.

import { describe, expect, it } from "vitest";

import { action, cashOut } from "./fixtures/signed-lists.ts";
import {
  compared,
  eur,
  FULL,
  list,
  play,
  run,
} from "./fixtures/steps-rounds.ts";

describe("check 7 recomputes a round's status and payout over its signed path", () => {
  it("a cash-out after two survived picks is won and pays P_2", async () => {
    const { seven, verdict } = await run(
      play([...list(2), cashOut(3, [0, 1])], "won", eur("21820", 2_182_000n)),
    );
    expect(seven.status).toBe("matches");
    expect(seven.comparisons.map(c => c.name)).toEqual([
      "seed",
      "step 1 losers",
      "step 2 losers",
      "status",
      "bet amount",
      "bet currency",
      "payout",
    ]);
    expect(compared(seven, "status")).toMatchObject({
      recomputed: "won",
      evidence: "won",
    });
    expect(compared(seven, "payout")).toMatchObject({
      recomputed: "21820 EUR",
      evidence: "21820 EUR",
    });
    expect(seven.note).toContain(FULL);
    expect(seven.details?.at(-1)).toEqual({
      label: "payout",
      value: "21820 EUR",
    });
    expect(verdict).toEqual({ kind: "matches" });
  });

  it("a surviving last pick is won and pays P_3, whatever the cash-out would have", async () => {
    const { seven, verdict } = await run(
      play(list(3), "won", eur("29090", 2_909_000n)),
    );
    expect(seven.status).toBe("matches");
    expect(verdict).toEqual({ kind: "matches" });
  });

  it("a losing pick is lost and pays 0", async () => {
    const { seven, verdict } = await run(
      play(list(2, [0, 0]), "lost", eur("0", 0n)),
    );
    expect(seven.status).toBe("matches");
    expect(compared(seven, "payout")?.recomputed).toBe("0 EUR");
    expect(verdict).toEqual({ kind: "matches" });
  });

  it("a time limit after a surviving pick at or above the bet is won", async () => {
    const { seven, verdict } = await run(
      play(list(2), "won", eur("21820", 2_182_000n), {
        closeReason: "expired",
      }),
    );
    expect(seven.status).toBe("matches");
    expect(verdict).toEqual({ kind: "matches" });
  });

  it("a time limit below the bet is lost and still pays the schedule's payout", async () => {
    // A house edge of 0.5: m_1 = 750, so P_1 = 750,000 is below the bet.
    const { seven, verdict } = await run(
      play(list(1), "lost", eur("7500", 750_000n), {
        closeReason: "expired",
        payoutTerms: {
          houseEdgeWad: "500000000000000000",
          maxMultiplierMilli: 4_294_967_295,
        },
      }),
    );
    expect(seven.status).toBe("matches");
    expect(compared(seven, "status")).toMatchObject({ recomputed: "lost" });
    expect(verdict).toEqual({ kind: "matches" });
  });

  it("a time limit at exactly the bet is won", async () => {
    // A house edge of 0 and one node with no loser would pay m = 1000; here
    // m_1 = floor(1000 * 3 / 2) = 1500 at edge 0, and a cap of 1000 pins P_1 to
    // the bet.
    const { verdict } = await run(
      play(list(1), "won", eur("10000", 1_000_000n), {
        closeReason: "expired",
        payoutTerms: { houseEdgeWad: "0", maxMultiplierMilli: 1000 },
      }),
    );
    expect(verdict).toEqual({ kind: "matches" });
  });

  it("a cancel is canceled, with no payout and no bet comparison", async () => {
    const { seven, verdict } = await run(
      play([action(1, "cancel", [], "cancel")], "canceled", undefined, {
        steps: [],
      }),
    );
    expect(seven.comparisons.map(c => c.name)).toEqual(["seed", "status"]);
    expect(seven.status).toBe("matches");
    expect(verdict).toEqual({ kind: "matches" });
  });

  it("the cap binds at the schedule's payout", async () => {
    const { seven } = await run(
      play(list(3), "won", eur("25000", 2_500_000n), {
        payoutTerms: {
          houseEdgeWad: "30000000000000000",
          maxMultiplierMilli: 2500,
        },
      }),
    );
    expect(seven.status).toBe("matches");
  });
});
