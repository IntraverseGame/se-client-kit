// Autoplay's run limits (W-61, T-31): the player's loss limit ("Stop if down
// by") and win limit ("Stop if up by") on the run's net, its rounds' payouts
// less their bets, as `bigint` base units. No start goes that could take the
// net loss past the loss limit (never an overshoot, the exact limit allowed);
// the run stops once the net profit reaches the win limit (the net, never one
// round's payout). The bet is 100 base units; a `won` round pays 200 and a
// `lost` one 0 unless the test says otherwise.

import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";
import { describe, expect, it } from "vitest";

import { createRunNet, roomFor } from "./autoplay-net.ts";
import type { AutoplayRequest } from "./autoplay-types.ts";
import {
  book,
  harness,
  type Harness,
  playRound,
  policyInput,
  read,
  REQUEST,
} from "./fixtures/autoplay.ts";
import { versioned } from "./fixtures/book.ts";

/** A `won` or `lost` result of the run's round paying `value` base units. */
const paying = (
  status: "won" | "lost",
  version: number,
  value: string,
  unit = "EUR",
): ValidSnapshotV2 =>
  versioned(
    {
      ...policyInput(status),
      payout: {
        value,
        decimals: 2,
        unit,
        normalized: Number(value) / 100,
        formatted: `${unit} ${value}`,
      },
    },
    version,
  );

/** Begins a run of `count` with the limits. */
const begun = (
  limits: Pick<AutoplayRequest, "lossLimit" | "winLimit">,
  count = 10,
): Harness => {
  const h = harness();
  expect(h.run.begin({ ...REQUEST, count, ...limits })).toEqual({ ok: true });
  return h;
};

/** Plays the round in flight to `result`, then the interval. */
const round = async (
  h: Harness,
  version: number,
  result: ValidSnapshotV2 | "won" | "lost",
): Promise<void> => {
  if (typeof result === "string") {
    await playRound(h, version, result);
  } else {
    await h.answer(read(book("starting", version)));
    h.see(result);
  }
  // A result that reached a limit stopped the run at once: no timer is armed.
  if (h.timers.length > 0) h.fire();
};

describe("autoplay's run limits (W-61)", () => {
  it("stops before a start that could take the net loss past the loss limit", async () => {
    const h = begun({ lossLimit: "250" });
    await round(h, 2, "lost");
    // Down 100: a second loss leaves it down 200, within 250.
    expect(h.starts).toHaveLength(2);
    await round(h, 4, "lost");
    // Down 200: a third loss would leave it down 300, past 250. No overshoot.
    expect(h.starts).toHaveLength(2);
    expect(h.run.state()).toEqual({
      kind: "stopped",
      reason: "loss-limit",
      started: 2,
    });
    expect(h.timers).toEqual([]);
  });

  it("starts a round whose loss would reach the loss limit exactly", async () => {
    const h = begun({ lossLimit: "300" });
    await round(h, 2, "lost");
    await round(h, 4, "lost");
    // Down 200: a loss reaches 300 exactly, which the limit allows.
    expect(h.starts).toHaveLength(3);
    await round(h, 6, "lost");
    expect(h.starts).toHaveLength(3);
    expect(h.run.state()).toMatchObject({ reason: "loss-limit" });
  });

  it("stops a start one base unit past the loss limit, mid-run", async () => {
    // Down 200 after two losses: a third loss would be 300, one over 299.
    const h = begun({ lossLimit: "299" });
    await round(h, 2, "lost");
    await round(h, 4, "lost");
    expect(h.starts).toHaveLength(2);
    expect(h.run.state()).toEqual({
      kind: "stopped",
      reason: "loss-limit",
      started: 2,
    });
    // At 300 the same third start goes.
    const exact = begun({ lossLimit: "300" });
    await round(exact, 2, "lost");
    await round(exact, 4, "lost");
    expect(exact.starts).toHaveLength(3);
  });

  it("counts a win back into the net before the loss limit", async () => {
    const h = begun({ lossLimit: "200" });
    await round(h, 2, "lost");
    await round(h, 4, "won");
    // Down 100, up 100: net 0, so two more losses fit.
    await round(h, 6, "lost");
    expect(h.starts).toHaveLength(4);
    await round(h, 8, paying("lost", 9, "50"));
    // Down 150 with a partial payout of 50: another loss would make 250.
    expect(h.starts).toHaveLength(4);
    expect(h.run.state()).toMatchObject({ reason: "loss-limit" });
  });

  it("stops once the net profit reaches the win limit", async () => {
    const h = begun({ winLimit: "100" });
    await round(h, 2, "won");
    expect(h.starts).toHaveLength(1);
    expect(h.run.state()).toEqual({
      kind: "stopped",
      reason: "win-limit",
      started: 1,
    });
  });

  it("goes on while the net profit is below the win limit, one payout above it", async () => {
    // One round pays 200, over the limit of 150, but the net is up only 100.
    const h = begun({ winLimit: "150" });
    await round(h, 2, "won");
    expect(h.starts).toHaveLength(2);
    expect(h.run.state().kind).toBe("running");
    await round(h, 4, "won");
    // Up 200: at or past 150.
    expect(h.starts).toHaveLength(2);
    expect(h.run.state()).toMatchObject({ reason: "win-limit" });
  });

  it("goes on one base unit below the win limit", async () => {
    const h = begun({ winLimit: "101" });
    await round(h, 2, "won");
    expect(h.starts).toHaveLength(2);
  });

  it("stops on the count before a limit, and keeps each run's net apart", async () => {
    const h = begun({ winLimit: "100" }, 1);
    await playRound(h, 2, "won");
    expect(h.run.state()).toMatchObject({ reason: "count" });
    // A new run starts its net from 0: the earlier win does not count.
    expect(h.run.begin({ ...REQUEST, winLimit: "100" })).toEqual({ ok: true });
    await round(h, 4, "lost");
    expect(h.starts).toHaveLength(3);
  });

  it("stops with the generic error on a payout not in the bet's currency", async () => {
    const h = begun({ lossLimit: "1000" });
    await h.answer(read(book("starting", 2)));
    h.see(paying("won", 3, "200", "USD"));
    expect(h.run.state()).toMatchObject({ reason: "error" });
    expect(h.timers).toEqual([]);
  });

  it("refuses to begin, sending nothing, with a loss limit below the bet", () => {
    const h = harness();
    expect(h.run.begin({ ...REQUEST, lossLimit: "99" })).toEqual({
      ok: false,
      refusal: "loss-limit",
    });
    expect(h.starts).toEqual([]);
    expect(h.run.begin({ ...REQUEST, lossLimit: "100" })).toEqual({
      ok: true,
    });
  });

  it.each(["0", "00", "-1", "1.5", "1e3", "", " 1", "abc", "0x10"])(
    "refuses to begin with a limit of %o",
    value => {
      const h = harness();
      expect(h.run.begin({ ...REQUEST, lossLimit: value })).toEqual({
        ok: false,
        refusal: "invalid-request",
      });
      expect(h.run.begin({ ...REQUEST, winLimit: value })).toEqual({
        ok: false,
        refusal: "invalid-request",
      });
      expect(h.starts).toEqual([]);
    },
  );
});

describe("a bet whose base units do not parse (fail closed)", () => {
  const unparsed = { value: "1.5", unit: "EUR", decimals: 2 };
  const parsed = { value: "100", unit: "EUR", decimals: 2 };

  it("leaves no room under any limit, or none", () => {
    expect(roomFor({}, unparsed)).toBe(false);
    expect(roomFor({ loss: 1000n }, unparsed)).toBe(false);
    expect(roomFor({ loss: 100n }, parsed)).toBe(true);
  });

  it("stops the run with error before the start, and is never counted", () => {
    const net = createRunNet();
    net.reset({ loss: 150n });
    expect(net.stopBefore(unparsed)).toBe("error");
    net.staked(unparsed);
    // Nothing was counted: a start of 100 still fits the limit of 150.
    expect(net.stopBefore(parsed)).toBeUndefined();
    net.staked(parsed);
    // Down 100: another 100 would be 200, past 150.
    expect(net.stopBefore(parsed)).toBe("loss-limit");
  });
});

describe("each result counted once, and a limit stopped at the result (W-61)", () => {
  it("counts a result read twice once: the same won read again", async () => {
    // Up 100 after one win; a double credit would make it 200, past 150.
    const h = begun({ winLimit: "150" });
    await h.answer(read(book("starting", 2)));
    h.see(book("won", 3));
    h.see(book("won", 4));
    h.run.see(read(book("won", 4)));
    expect(h.run.state().kind).toBe("running");
    expect(h.timers).toHaveLength(1);
    h.fire();
    expect(h.starts).toHaveLength(2);
  });

  it("counts a start answered with its result once, then the same read", async () => {
    const h = begun({ lossLimit: "200" });
    // The start's own answer is the loss; the poll reads it again.
    await h.answer(read(book("lost", 3)));
    h.see(book("lost", 4));
    // Down 100 once (not 200): a second loss reaches 200 exactly, allowed.
    expect(h.run.state().kind).toBe("running");
    h.fire();
    expect(h.starts).toHaveLength(2);
  });

  it("stops at the result that reaches the win limit, before the interval", async () => {
    const h = begun({ winLimit: "100" });
    await h.answer(read(book("starting", 2)));
    h.see(book("won", 3));
    // No interval passes: the run stopped at the result, with no timer.
    expect(h.timers).toEqual([]);
    expect(h.run.state()).toEqual({
      kind: "stopped",
      reason: "win-limit",
      started: 1,
    });
  });

  it("stops at the result after which another loss would pass the loss limit", async () => {
    const h = begun({ lossLimit: "150" });
    await h.answer(read(book("lost", 2)));
    // Down 100: another 100 would be 200, past 150. Stopped with no timer.
    expect(h.timers).toEqual([]);
    expect(h.run.state()).toMatchObject({
      kind: "stopped",
      reason: "loss-limit",
    });
    expect(h.starts).toHaveLength(1);
  });

  it("stops at the result that reaches the win limit even when the bet is no longer offered", async () => {
    const h = begun({ winLimit: "100" });
    await h.answer(read(book("starting", 2)));
    // The result no longer offers the run's bet: the win limit needs none.
    h.see(
      book("won", 3, bet => {
        (bet["minBet"] as Record<string, unknown>)["value"] = "500";
      }),
    );
    expect(h.timers).toEqual([]);
    expect(h.run.state()).toEqual({
      kind: "stopped",
      reason: "win-limit",
      started: 1,
    });
  });
});
