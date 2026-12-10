// Autoplay's run after a book round whose result came from its start's answer
// (W-86, W-61, T-31): the answer's result lets the next start wait only the
// interval, not the Snapshot read, counts its payout for the run's net, and
// lets a run begin after such a round. The bet is 100 base units.

import { describe, expect, it } from "vitest";

import { book, harness, read, REQUEST } from "./fixtures/autoplay.ts";

/** The book fixture's round. */
const ROUND_ID = String(book("starting", 3).roundId);

/** A payout of `value` base units in the bet's currency. */
const paid = (value: string) => ({ value, unit: "EUR", decimals: 2 });

describe("autoplay and a result from the start's answer (W-86)", () => {
  it("arms the next start when the start's answer gave the result of a `starting` round (W-86)", async () => {
    // The result came from the start's answer: the run waits the interval,
    // not the Snapshot read.
    const h = harness();
    h.run.begin(REQUEST);
    h.early.set(ROUND_ID, paid("200"));
    await h.answer(read(book("starting", 3)));
    expect(h.timers.map(timer => timer.ms)).toEqual([REQUEST.minIntervalMs]);
    h.fire();
    expect(h.starts).toHaveLength(2);
  });

  it("waits for the result while the start's answer gave none", async () => {
    const h = harness();
    h.run.begin(REQUEST);
    await h.answer(read(book("starting", 3)));
    expect(h.timers).toEqual([]);
  });

  it("begins after a round whose result came from its start's answer (W-86)", () => {
    const h = harness(book("starting", 3));
    expect(h.run.begin(REQUEST)).toEqual({ ok: false, refusal: "busy" });
    h.early.set(ROUND_ID, paid("200"));
    expect(h.run.begin(REQUEST)).toEqual({ ok: true });
  });

  it("counts the answer's payout for the run's net, and stops at the win limit (W-61)", async () => {
    const h = harness();
    expect(h.run.begin({ ...REQUEST, count: 10, winLimit: "100" })).toEqual({
      ok: true,
    });
    h.early.set(ROUND_ID, paid("200"));
    await h.answer(read(book("starting", 3)));
    expect(h.timers).toEqual([]);
    expect(h.run.state()).toMatchObject({
      kind: "stopped",
      reason: "win-limit",
    });
  });

  it("stops the run on an answer's payout in another currency (W-61)", async () => {
    const h = harness();
    h.run.begin(REQUEST);
    h.early.set(ROUND_ID, { ...paid("200"), unit: "USD" });
    await h.answer(read(book("starting", 3)));
    expect(h.timers).toEqual([]);
    expect(h.run.state()).toMatchObject({ kind: "stopped", reason: "error" });
  });
});
