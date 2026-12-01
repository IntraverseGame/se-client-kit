// VT-2, VT-19 (specs/verify-page.md): the steps payout schedule against the
// fairness kernel's public vector set `kernel/public/v1/steps-payout`, every
// vector replayed with its own values (each step's node, multiplier, payout, and
// RTP), and the input checks the set states but no vector reaches (its 16
// vectors are all valid, so the refusals are the page's own, V-12 item 7).

import { describe, expect, it } from "vitest";

import { field, vectorsOf } from "./fixtures/kernel-vectors.ts";
import { KernelError } from "./kernel-error.ts";
import { kernelFor } from "./kernels.ts";
import {
  stepsSchedule,
  type StepsPayoutNode,
  type StepsPayoutTerms,
} from "./steps-payout.ts";

const vectors = vectorsOf("steps-payout");

/** A vector's terms and path, as the schedule takes them. */
const callOf = (input: Readonly<Record<string, unknown>>, where: string) => {
  const terms = input["terms"] as Record<string, unknown>;
  return {
    terms: {
      nodes: terms["nodes"] as StepsPayoutNode[],
      houseEdgeWad: BigInt(field(terms, "houseEdgeWad", where)),
      maxMultiplierMilli: BigInt(Number(terms["maxMultiplierMilli"])),
    } satisfies StepsPayoutTerms,
    path: input["path"] as number[],
    bet: BigInt(field(input, "bet", where)),
  };
};

const errorOf = (call: () => unknown): string => {
  try {
    call();
  } catch (error) {
    if (error instanceof KernelError) return error.code;
    throw error;
  }
  return "no error";
};

const run = (terms: StepsPayoutTerms, path: number[], bet: bigint) =>
  errorOf(() => stepsSchedule(terms, path, bet));

describe("the vendored kernel/public/v1/steps-payout set", () => {
  it("holds vectors named under its set id", () => {
    expect(vectors).toHaveLength(16);
    for (const vector of vectors) {
      expect(vector.id.startsWith("kernel/public/v1/steps-payout/")).toBe(true);
    }
    expect(new Set(vectors.map(v => v.id)).size).toBe(vectors.length);
  });

  it("gives each vector terms, a path, and a base-10 bet, and a list of steps, never an error", () => {
    for (const vector of vectors) {
      const { terms, path, bet } = vector.input;
      expect(Array.isArray((terms as { nodes?: unknown }).nodes)).toBe(true);
      expect(Array.isArray(path)).toBe(true);
      expect(typeof bet).toBe("string");
      expect(bet).toMatch(/^(0|[1-9][0-9]*)$/u);
      expect(vector.error).toBeUndefined();
      expect(Array.isArray(vector.expected["steps"])).toBe(true);
    }
  });

  it.each(vectors.map(v => [v.id, v]))(
    "%s: every step's node, multiplier, payout, and RTP",
    (_, vector) => {
      const { terms, path, bet } = callOf(vector.input, vector.id);
      const got = stepsSchedule(terms, path, bet).map(step => ({
        node: step.node,
        multiplierMilli: String(step.multiplierMilli),
        payout: String(step.payout),
        rtp: step.rtp,
      }));
      expect(got).toEqual(vector.expected["steps"]);
    },
  );

  it("is kernel 1's steps payout", () => {
    expect(kernelFor(1)?.stepsPayout).toBe(stepsSchedule);
  });
});

describe("the input checks no vector reaches, in the set's order", () => {
  const nodes = [
    { options: 3, losers: 1, next: [1] },
    { options: 3, losers: 1, next: [] },
  ];
  const TERMS: StepsPayoutTerms = {
    nodes,
    houseEdgeWad: 30_000_000_000_000_000n,
    maxMultiplierMilli: 4_294_967_295n,
  };
  const MAX = (1n << 128n) - 1n;

  it.each([10n ** 18n, -1n])("refuses a house edge of %s", houseEdgeWad => {
    expect(run({ ...TERMS, houseEdgeWad }, [0], 1n)).toBe(
      "house-edge-out-of-range",
    );
  });

  it("refuses a multiplier cap of 0, before the bet", () => {
    expect(run({ ...TERMS, maxMultiplierMilli: 0n }, [0], 0n)).toBe(
      "max-multiplier-out-of-range",
    );
  });

  it.each([0n, -1n, MAX + 1n])("refuses a bet of %s", bet => {
    expect(run(TERMS, [0], bet)).toBe("bet-out-of-range");
  });

  it("refuses a node the terms lack", () => {
    expect(run(TERMS, [0, 5], 1000n)).toBe("n-out-of-range");
  });

  it.each([3, 4, -1])("refuses a node with %s losers of 3 options", losers => {
    expect(run({ ...TERMS, nodes: [{ options: 3, losers }] }, [0], 1000n)).toBe(
      "k-out-of-range",
    );
  });

  it("refuses a payout above 2^128 - 1, and takes the largest that fits", () => {
    expect(run(TERMS, [0], MAX)).toBe("payout-too-large");
    expect(
      stepsSchedule({ ...TERMS, maxMultiplierMilli: 1000n }, [0], MAX),
    ).toMatchObject([{ payout: MAX }]);
  });

  it("schedules an empty path as no step", () => {
    expect(stepsSchedule(TERMS, [], 1000n)).toEqual([]);
  });
});
