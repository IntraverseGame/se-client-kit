// Autoplay's run under the operator's policy (W-61, T-31): the latest
// Snapshot's `context.autoplay` is the only source; a run begins only when it
// allows it (a count it offers, an interval of at least its own, a loss limit
// where it requires one), and a later Snapshot that removes the policy or
// changes it so it no longer allows the run stops it at once, the round in
// flight finishing; nothing resumes it. Fakes as in autoplay-run.test.ts.

import { describe, expect, it } from "vitest";

import type { AutoplayPolicy } from "./autoplay-policy.ts";
import {
  book,
  harness,
  playRound,
  POLICY,
  read,
  REQUEST,
  stopped,
  withPolicy,
} from "./fixtures/autoplay.ts";
import { bookInput } from "./fixtures/book.ts";
import { validated } from "./fixtures/vectors.ts";

/** A book Snapshot of `status` at `version` stating `policy` (or none). */
const stating = (
  status: "idle" | "starting" | "won" | "lost",
  version: number,
  policy: AutoplayPolicy | null,
) =>
  validated({
    ...withPolicy(bookInput(status), policy ?? undefined),
    version,
  });

describe("autoplay's policy, from the latest Snapshot (W-61)", () => {
  it("refuses to begin, sending nothing, unless the policy allows the run", () => {
    const off = harness(stating("idle", 1, null));
    expect(off.run.begin(REQUEST)).toEqual({ ok: false, refusal: "policy" });
    const strict = harness(
      stating("idle", 1, {
        counts: [10, 25],
        minIntervalMs: 3000,
        requireLossLimit: true,
      }),
    );
    for (const wanted of [
      // A count the policy does not offer.
      { ...REQUEST, count: 3, minIntervalMs: 3000, lossLimit: "500" },
      // An interval below the policy's.
      { ...REQUEST, count: 10, minIntervalMs: 2999, lossLimit: "500" },
      // No loss limit where the policy requires one.
      { ...REQUEST, count: 10, minIntervalMs: 3000 },
    ]) {
      expect(strict.run.begin(wanted)).toEqual({
        ok: false,
        refusal: "policy",
      });
    }
    expect([off, strict].flatMap(each => each.starts)).toEqual([]);
    expect(
      strict.run.begin({
        ...REQUEST,
        count: 10,
        minIntervalMs: 3000,
        lossLimit: "500",
      }),
    ).toEqual({ ok: true });
  });

  it("refuses to begin when the counts are not strictly ascending", () => {
    const h = harness(
      stating("idle", 1, {
        counts: [5, 3],
        minIntervalMs: 0,
        requireLossLimit: false,
      }),
    );
    expect(h.run.begin(REQUEST)).toEqual({ ok: false, refusal: "policy" });
    expect(h.starts).toEqual([]);
  });

  it.each<[string, AutoplayPolicy | null]>([
    ["removes the policy", null],
    ["no longer offers the count", { ...POLICY, counts: [1, 2, 5] }],
    ["asks a longer interval", { ...POLICY, minIntervalMs: 2501 }],
    ["now requires a loss limit", { ...POLICY, requireLossLimit: true }],
  ])(
    "stops at once, the round in flight finishing, when a Snapshot %s",
    async (_, later) => {
      const h = harness();
      h.run.begin(REQUEST);
      await h.answer(read(book("starting", 2)));
      // The round's result states the changed policy: no next start.
      h.see(stating("won", 3, later));
      expect(stopped(h)).toBe("policy");
      expect(h.timers).toEqual([]);
      expect(h.starts).toHaveLength(1);
      // A later Snapshot that restores the policy resumes nothing.
      h.see(book("idle", 4));
      expect(stopped(h)).toBe("policy");
      expect(h.starts).toHaveLength(1);
    },
  );

  it("stops before the next start when the latest Snapshot no longer allows the run", async () => {
    const h = harness();
    h.run.begin(REQUEST);
    await playRound(h, 2);
    expect(h.timers).toHaveLength(1);
    // A Snapshot the run did not see (the session's latest) removed it.
    h.state.latest = stating("won", 4, null);
    h.fire();
    expect(stopped(h)).toBe("policy");
    expect(h.starts).toHaveLength(1);
  });

  it("goes on while a changed policy still allows the run", async () => {
    const h = harness();
    h.run.begin(REQUEST);
    await h.answer(read(book("starting", 2)));
    h.see(stating("won", 3, { ...POLICY, counts: [3], minIntervalMs: 2500 }));
    expect(h.run.state()).toEqual({ kind: "running", count: 3, left: 2 });
    expect(h.timers.map(timer => timer.ms)).toEqual([2500]);
  });

  it("stops when a read withdraws the policy while a start is in flight, and sends no further start", async () => {
    const h = harness();
    h.run.begin(REQUEST);
    expect(h.starts).toHaveLength(1);
    // A poll lands while the start is still in flight: the policy is gone.
    h.see(stating("idle", 2, null));
    expect(stopped(h)).toBe("policy");
    // The start's own answer, its result, arms nothing.
    await h.answer(read(book("won", 3)));
    expect(stopped(h)).toBe("policy");
    expect(h.timers).toEqual([]);
    expect(h.starts).toHaveLength(1);
  });

  it("judges the policy by the latest Snapshot, not an earlier round's late read (W-86)", async () => {
    const h = harness();
    h.run.begin(REQUEST);
    // The first round's result came from its start's answer: the next start
    // goes after the interval, before the round's own read lands.
    const first = book("starting", 3);
    h.early.set(String(first.roundId), {
      value: "200",
      unit: "EUR",
      decimals: 2,
    });
    await h.answer(read(first));
    h.fire();
    expect(h.starts).toHaveLength(2);
    const next = validated({
      ...withPolicy(bookInput("starting"), POLICY),
      roundId: "01927c61-4d5e-7f6a-9b7c-8d9e0f1a2b3d",
      version: 9,
    });
    await h.answer(read(next));
    // The first round's read lands now, older than the next round's
    // Snapshot, and states no policy: the latest one still allows the run.
    h.run.see(read(stating("won", 8, null)));
    expect(h.run.state()).toEqual({ kind: "running", count: 3, left: 1 });
  });
});
