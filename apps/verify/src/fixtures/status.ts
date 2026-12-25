// Test fixtures of the verifier status page: valid bodies for every state, and
// a clock that a test moves by hand.

import type { ChainReadClock } from "../chain-read.ts";
import { ROUND_ID } from "./page.ts";

export type Body = Readonly<Record<string, unknown>>;

export const STATUS_URL = "https://se.example/verify/v1/status";
export const SWEPT_AT = "2026-01-02T03:04:05Z";
export const FIRST_SEEN_AT = "2026-01-01T00:00:00Z";
export const OTHER_ROUND_ID = "01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c0e";

export const mismatchOf = (
  roundId: string = ROUND_ID,
  check = "payout",
): Body => ({ roundId, check, firstSeenAt: FIRST_SEEN_AT });

export const coverageOf = (overrides: Body = {}): Body => ({
  scopeFrom: "2025-12-01T00:00:00Z",
  scopeTo: "2026-01-02T03:00:00Z",
  roundsInScope: 12_345,
  roundsChecked: 12_340,
  roundsUnchecked: 5,
  oldestUncheckedSeconds: 5_400,
  scope: "Settled config rounds; book rounds are not covered.",
  ...overrides,
});

export const statusBody = (overrides: Body = {}): Body => ({
  state: "ok",
  asOf: "2026-01-02T03:10:00Z",
  mismatches: { count: 0, rounds: [] },
  coverage: coverageOf(),
  lastSweep: { completedAt: SWEPT_AT, durationSeconds: 61 },
  tail: { completedAt: SWEPT_AT, lagSeconds: 12 },
  kernel: { version: 1 },
  incidents: [],
  ...overrides,
});

export const mismatchBody = (
  count = 1,
  rounds: readonly Body[] = [mismatchOf()],
): Body => statusBody({ state: "mismatch", mismatches: { count, rounds } });

const settle = async (): Promise<void> => {
  for (let turn = 0; turn < 40; turn += 1) {
    // oxlint-disable-next-line no-await-in-loop -- each turn settles one more continuation
    await Promise.resolve();
  }
};

export const manualClock = (startMs = 1_000_000) => {
  let now = startMs;
  let next = 0;
  const timers = new Map<number, { at: number; run: () => void }>();
  const clock: ChainReadClock = {
    setTimeout: (run, ms) => {
      next += 1;
      timers.set(next, { at: now + ms, run });
      return next;
    },
    clearTimeout: handle => {
      if (typeof handle === "number") timers.delete(handle);
    },
  };
  return {
    clock,
    now: () => now,
    pending: () => timers.size,
    settle,
    /** Moves the wall clock alone, as a suspended or reset machine does. */
    jump: (ms: number) => {
      now += ms;
    },
    advance: async (ms: number): Promise<void> => {
      const end = now + ms;
      await settle();
      for (;;) {
        const [due] = [...timers]
          .filter(([, timer]) => timer.at <= end)
          .toSorted(([, a], [, b]) => a.at - b.at);
        if (due === undefined) break;
        const [handle, timer] = due;
        timers.delete(handle);
        now = Math.max(now, timer.at);
        timer.run();
        // oxlint-disable-next-line no-await-in-loop -- a timer's continuation runs before the next timer
        await settle();
      }
      now = Math.max(now, end);
    },
  };
};
