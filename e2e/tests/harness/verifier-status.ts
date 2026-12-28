// The verifier status bodies the fake verify API answers with (V-43).

import { UNKNOWN_ROUND_ID, VERIFY_ROUND_ID } from "./verify-rounds.ts";

type Body = Readonly<Record<string, unknown>>;

const SWEPT_AT = "2026-01-02T03:04:05Z";

/** A clock at which the bodies' last full check is recent (V-43). */
export const REPORTED_AT = new Date("2026-01-02T03:10:00Z");

const statusBody = (state: string, mismatches: Body): Body => ({
  state,
  asOf: "2026-01-02T03:10:00Z",
  mismatches,
  coverage: {
    scopeFrom: "2025-12-01T00:00:00Z",
    scopeTo: "2026-01-02T03:00:00Z",
    roundsInScope: 12_345,
    roundsChecked: 12_340,
    roundsUnchecked: 5,
    oldestUncheckedSeconds: 240,
    scope:
      "Settled config rounds since the scope began. Book rounds are not covered.",
  },
  lastSweep: { completedAt: SWEPT_AT, durationSeconds: 61 },
  tail: { completedAt: SWEPT_AT, lagSeconds: 12 },
  kernel: { version: 1 },
});

/** A status with no open mismatch, in `state`. */
export const statusIn = (
  state: "ok" | "starting" | "stale" | "degraded",
): Body => statusBody(state, { count: 0, rounds: [] });

/** Open mismatches: two linked rounds and one hostile entry, of `count`. */
export const mismatchStatus = (count = 3): Body =>
  statusBody("mismatch", {
    count,
    rounds: [
      {
        roundId: VERIFY_ROUND_ID,
        check: "payout",
        firstSeenAt: "2026-01-01T10:00:00Z",
      },
      {
        roundId: UNKNOWN_ROUND_ID,
        check: "seed_commitment",
        firstSeenAt: "2026-01-01T11:30:00Z",
      },
      {
        roundId: `<img src=x onerror=alert(1)>${"x".repeat(200)}`,
        check: "a_check_this_page_does_not_know",
        firstSeenAt: "2026-01-01T12:00:00Z",
      },
    ],
  });
