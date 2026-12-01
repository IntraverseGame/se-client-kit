// VT-19 (specs/verify-page.md, V-12 item 7, #290): a tampered round fails check 7 (a payout, a
// status, a bet, or the terms off the signed ones) and never reads "matches";
// glue in `fixtures/steps-rounds.ts`.

import { describe, expect, it } from "vitest";

import { action, cashOut } from "./fixtures/signed-lists.ts";
import {
  BET,
  compared,
  eur,
  failed,
  list,
  play,
  run,
} from "./fixtures/steps-rounds.ts";
import type {
  CreateRoundAuthEvidence,
  NewRoundEvidence,
} from "./round-evidence.ts";

describe("a tampered round fails check 7 and never matches", () => {
  const cashedOut = [...list(2), cashOut(3, [0, 1])];

  it("a payout one base unit off", async () => {
    const { seven, verdict } = await run(
      play(cashedOut, "won", eur("21820.01", 2_182_001n)),
    );
    expect(failed(seven)).toEqual(["payout"]);
    expect(verdict).toEqual({ kind: "mismatch", failed: [7] });
  });

  it("a won status with a losing pick", async () => {
    const { seven, verdict } = await run(
      play(list(2, [0, 0]), "won", eur("21820", 2_182_000n)),
    );
    expect(failed(seven)).toEqual(["status", "payout"]);
    expect(compared(seven, "status")?.recomputed).toBe("lost");
    expect(verdict.kind).toBe("mismatch");
  });

  it("a lost status with a cash-out", async () => {
    const { seven, verdict } = await run(
      play(cashedOut, "lost", eur("21820", 2_182_000n)),
    );
    expect(failed(seven)).toEqual(["status"]);
    expect(verdict.kind).toBe("mismatch");
  });

  it("a losing pick that pays something", async () => {
    const { seven } = await run(
      play(list(2, [0, 0]), "lost", eur("21820", 2_182_000n)),
    );
    expect(failed(seven)).toEqual(["payout"]);
  });

  it("a payout above the multiplier cap", async () => {
    const { seven } = await run(
      play(list(3), "won", eur("29090", 2_909_000n), {
        payoutTerms: {
          houseEdgeWad: "30000000000000000",
          maxMultiplierMilli: 2500,
        },
      }),
    );
    expect(failed(seven)).toEqual(["payout"]);
    expect(compared(seven, "payout")?.recomputed).toBe("25000 EUR");
  });

  it("a status of won at a time limit below the bet", async () => {
    const { seven } = await run(
      play(list(1), "won", eur("7500", 750_000n), {
        closeReason: "expired",
        payoutTerms: {
          houseEdgeWad: "500000000000000000",
          maxMultiplierMilli: 4_294_967_295,
        },
      }),
    );
    expect(failed(seven)).toEqual(["status"]);
  });

  it("a canceled status over a cash-out", async () => {
    const { seven, verdict } = await run(play(cashedOut, "canceled"));
    // The body has no payout, so the payout comparison fails with the status.
    expect(failed(seven)).toEqual(["status", "payout"]);
    expect(compared(seven, "status")?.recomputed).toBe("won");
    expect(verdict.kind).toBe("mismatch");
  });

  it("a won status over a cancel", async () => {
    const { seven } = await run(
      play([action(1, "cancel", [], "cancel")], "won", undefined, {
        steps: [],
      }),
    );
    expect(failed(seven)).toEqual(["status"]);
  });

  it("a body's bet that is not the signed one, so no payout is computed", async () => {
    const { seven } = await run(
      play(cashedOut, "won", eur("43640", 4_364_000n), {
        bet: { value: 2_000_000n, decimals: 2, currency: "EUR" },
      }),
    );
    expect(failed(seven)).toEqual(["bet amount", "payout"]);
    expect(compared(seven, "payout")?.recomputed).toBeUndefined();
  });

  it("another currency than the signed one", async () => {
    const { seven } = await run(
      play(cashedOut, "won", eur("21820", 2_182_000n), {
        bet: { value: BET, decimals: 2, currency: "USD" },
      }),
    );
    expect(failed(seven)).toContain("bet currency");
  });

  it("no signed authorization, and no payout in the body", async () => {
    const none = await run(
      play(cashedOut, "won", eur("21820", 2_182_000n), {
        createRoundAuth: undefined,
      }),
    );
    expect(none.seven.status).toBe("mismatch");
    const missing = await run(play(cashedOut, "won"));
    expect(failed(missing.seven)).toEqual(["payout"]);
  });

  it("a house edge the kernel refuses, as a refusal and not an exception", async () => {
    const { seven, verdict } = await run(
      play(cashedOut, "won", eur("21820", 2_182_000n), {
        payoutTerms: {
          houseEdgeWad: "1000000000000000000",
          maxMultiplierMilli: 4_294_967_295,
        },
      }),
    );
    expect(seven.status).toBe("mismatch");
    expect(seven.note).toContain("house-edge-out-of-range");
    expect(verdict).toEqual({ kind: "mismatch", failed: [7] });
  });

  it("a payout the kernel refuses as too large", async () => {
    const { seven } = await run(
      play(cashedOut, "won", eur("21820", 2_182_000n), {
        bet: { value: 1n << 128n, decimals: 2, currency: "EUR" },
        createRoundAuth: {
          newRound: {
            betAmount: 1n << 128n,
            currency: "EUR",
          } as NewRoundEvidence,
        } as CreateRoundAuthEvidence,
      }),
    );
    expect(seven.note).toContain("bet-out-of-range");
  });
});
