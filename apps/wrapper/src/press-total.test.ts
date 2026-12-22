// T-96, what one press of several rounds paid in all (W-104): each released
// result of the press shows the sum of its rounds' payouts so far against the
// sum of their stakes, in base units and never rounded; another press, or a
// round of no press, keeps its own; and the bar words the result from the sum.

import type { RoundState } from "@intraverse/se-client-shell";
import { describe, expect, it } from "vitest";

import { allText, mount, statusHeading } from "./fixtures/app.ts";
import { snapshotVector } from "./fixtures/vectors.ts";
import { messagesFor } from "./messages.ts";
import { createPressTotals } from "./press-total.ts";
import type { RoundCheck, ShownAmount } from "./round-input.ts";
import { sumParts } from "./stake-total.ts";
import type { OverlapResult, OverlapView } from "./view-options.ts";

const m = messagesFor("en").messages;
const WON = snapshotVector("book-playback-won-rtp");

const READY: RoundCheck = {
  verdict: "ready",
  outOfSync: false,
  cashOutOffered: false,
  bet: { value: "100", unit: "EUR" },
};

const eur = (value: string, formatted: string): ShownAmount => ({
  value,
  decimals: 2,
  unit: "EUR",
  formatted,
});

/** Round `roundId` released, `status` with `payout`. */
const released = (
  roundId: string,
  status: "won" | "lost",
  payout: ShownAmount,
): OverlapResult => ({
  roundId,
  snapshot: { ...WON, roundId, status, payout },
  check: READY,
});

const roundOf = (roundId: string, batch?: string): RoundState => ({
  roundId,
  bet: { value: "100", unit: "EUR" },
  verdict: "ready",
  outOfSync: false,
  cashOutOffered: false,
  over: true,
  seeded: {
    ruleSet: "player-seed",
    kind: "book",
    stage: "started",
    revealChecked: false,
  },
  ...(batch === undefined ? {} : { batch }),
});

describe("a press's running total", () => {
  it("adds each of its rounds' payouts and stakes, in bet order", () => {
    const totals = createPressTotals();
    const shown = [
      totals.add(released("a", "won", eur("50", "€0.50")), roundOf("a", "p")),
      totals.add(released("b", "lost", eur("0", "€0.00")), roundOf("b", "p")),
      totals.add(released("c", "won", eur("194", "€1.94")), roundOf("c", "p")),
    ];
    expect(shown.map(each => each.total?.payout.formatted)).toEqual([
      "0.50",
      "0.50",
      "2.44",
    ]);
    expect(shown.map(each => each.total?.payout.value)).toEqual([
      "50",
      "50",
      "244",
    ]);
    expect(shown.map(each => each.total?.stake.value)).toEqual([
      "100",
      "200",
      "300",
    ]);
  });

  it("keeps each press's own, and leaves a round of no press as it is", () => {
    const totals = createPressTotals();
    totals.add(released("a", "won", eur("194", "€1.94")), roundOf("a", "p"));
    const other = totals.add(
      released("b", "won", eur("150", "€1.50")),
      roundOf("b", "q"),
    );
    const alone = totals.add(
      released("c", "won", eur("194", "€1.94")),
      roundOf("c"),
    );
    expect(other.total?.payout.formatted).toBe("1.50");
    expect(alone.total).toBeUndefined();
  });

  it("adds no canceled round, and has no total once a payout is unknown", () => {
    const totals = createPressTotals();
    const { payout: _payout, ...unpaid } = WON;
    totals.add(released("a", "won", eur("50", "€0.50")), roundOf("a", "p"));
    const canceled = totals.add(
      {
        roundId: "b",
        snapshot: { ...unpaid, roundId: "b", status: "canceled" },
        check: READY,
      },
      roundOf("b", "p"),
    );
    const afterCancel = totals.add(
      released("c", "won", eur("194", "€1.94")),
      roundOf("c", "p"),
    );
    expect(canceled.total).toBeUndefined();
    expect(afterCancel.total?.payout.value).toBe("244");
    expect(afterCancel.total?.stake.value).toBe("200");

    // A won round with no payout: the press's sum is not known any more.
    totals.add(
      {
        roundId: "d",
        snapshot: { ...unpaid, roundId: "d", status: "won" },
        check: READY,
      },
      roundOf("d", "p"),
    );
    const after = totals.add(
      released("e", "won", eur("194", "€1.94")),
      roundOf("e", "p"),
    );
    expect(after.total).toBeUndefined();
  });

  it("shows no sum that a figure would have to round", () => {
    expect(sumParts([eur("100", "€1"), eur("150", "€1.50")])).toBeUndefined();
    // "€1" for 1.50: a figure the server cut, never summed as 2.
    expect(sumParts([eur("150", "€1"), eur("100", "€1")])).toBeUndefined();
    expect(sumParts([eur("100", "€1.00"), eur("150", "€1.50")])).toEqual({
      figure: "2.50",
      code: "EUR",
    });
  });
});

describe("the bar showing a press's round (W-104)", () => {
  it("words the result and shows the payout from the press's total", () => {
    const ui = mount();
    ui.app.connect({
      readSnapshot: () => new Promise(() => {}),
      intents: { start: () => {} },
    });
    const { payout: _payout, ...rest } = WON;
    ui.app.accept(
      {
        kind: "snapshot",
        snapshot: { ...rest, roundId: "next", status: "starting", version: 3 },
        check: READY,
      },
      "poll",
    );
    // This round lost; the press's three rounds paid 2.44 against 3.00.
    const view: OverlapView = {
      full: false,
      fullForFree: false,
      recent: () => [],
      result: {
        ...released("c", "lost", eur("0", "€0.00")),
        total: {
          payout: eur("244", "2.44"),
          stake: { value: "300", unit: "EUR" },
        },
      },
    };
    ui.app.overlap(view);
    expect(statusHeading(ui.host)).toBe(m["status.partReturned"]);
    expect(allText(ui.host)).toContain("2.44");
  });
});
