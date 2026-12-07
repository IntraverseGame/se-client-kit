// RFC-009, W-86, W-87: `startRound` sends `playerSeedHash` with the bet, the same
// bytes on a repeat; a bet refused before anything moved
// (`PREVIOUS_ROUND_SETTLING`, `RECORDS_BEHIND`) is answered once.

import { beforeEach, describe, expect, it } from "vitest";

import { startBody, startingSnapshot } from "./fixtures/play-bodies.ts";
import {
  createServerHarness,
  type ServerHarness,
} from "./fixtures/server-harness.ts";
import { startRound } from "./operations.ts";

const hex = (byte: string, n: number): string => `0x${byte.repeat(n)}`;

let h: ServerHarness;

beforeEach(() => {
  h = createServerHarness();
});

describe("startRound with the player seed hash", () => {
  const seeded = { ...startBody, playerSeedHash: hex("ef", 32) };

  it("sends playerSeedHash in the body, the same on a repeat", async () => {
    h.server.answer(
      "startRound",
      { kind: "problem", status: 503, code: "UNAVAILABLE", retryable: true },
      { kind: "success", body: startingSnapshot },
    );
    const { error } = await h.settle(
      startRound(h.transport, seeded, h.auth),
      5_000,
    );
    expect(error).toBeUndefined();
    expect(h.server.served.map(s => s.rawBody)).toEqual([
      JSON.stringify(seeded),
      JSON.stringify(seeded),
    ]);
  });

  it.each(["PREVIOUS_ROUND_SETTLING", "RECORDS_BEHIND"] as const)(
    "answers %s once, as a ProblemError",
    async code => {
      h.server.answer("startRound", {
        kind: "problem",
        status: 503,
        code,
        retryable: true,
      });
      const { error } = await h.settle(
        startRound(h.transport, seeded, h.auth),
        5_000,
      );
      expect(error).toMatchObject({ problem: { code, retryable: true } });
      expect(h.server.served).toHaveLength(1);
    },
  );
});
