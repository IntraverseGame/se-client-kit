// T-96, a press's total once its results have shown (W-104): the bar shows a
// round of the latest press of several rounds with that press's total, not the
// round's own payout, after the released results stop showing; a round of no
// press, or of a later press, ends it.

import type {
  RoundResult,
  RoundState,
  ValidSnapshotV2,
} from "@intraverse/se-client-shell";
import { describe, expect, it } from "vitest";

import { statusHeading } from "./fixtures/app.ts";
import { validSnapshot } from "./fixtures/fake-session.ts";
import { manualTimers } from "./fixtures/manual-timers.ts";
import { wired } from "./fixtures/wired.ts";
import { messagesFor } from "./messages.ts";
import { RESULT_SHOW_MS } from "./overlap-wiring.ts";
import { createPressTotals } from "./press-total.ts";
import { overlapResultOf } from "./session-read.ts";

const m = messagesFor("en").messages;
const WON = validSnapshot("book-playback-won-rtp");

/** Round `roundId`, ended with `value` paid (written `formatted`). */
const ended = (
  roundId: string,
  value: string,
  formatted: string,
): ValidSnapshotV2 =>
  Object.assign(structuredClone(WON), {
    roundId,
    status: value === "0" ? "lost" : "won",
    payout: { ...WON.payout, value, formatted },
  });

/** Round `roundId`'s released result, a round of press `batch` if given. */
const released = (snapshot: ValidSnapshotV2, batch?: string): RoundResult => {
  const round: RoundState = {
    roundId: snapshot.roundId ?? "",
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
  };
  return { round, snapshot };
};

const BALL_A = ended("ball-a", "50", "€0.50");
const BALL_B = ended("ball-b", "0", "€0.00");
const BALL_C = ended("ball-c", "194", "€1.94");

/** Round `snapshot`'s before it ended, as its start's answer shows it. */
const starting = (snapshot: ValidSnapshotV2): ValidSnapshotV2 => {
  const { payout: _payout, ...rest } = snapshot;
  return { ...rest, status: "starting" } as ValidSnapshotV2;
};

/** The pills' win field. */
const winOf = (host: HTMLElement): string | null | undefined =>
  host.querySelector(".se-win .se-field__value")?.textContent;

describe("a press's total once its results have shown (W-104)", () => {
  it("stays on the bar when it shows a round of that press again", async () => {
    const timers = manualTimers();
    // The press's last start was answered: the bar shows that round starting.
    const ui = await wired(
      fake => {
        fake.overlap.setDepth(8);
        fake.reads.push({ kind: "snapshot", snapshot: starting(BALL_C) });
      },
      { timers },
    );
    ui.fake.overlap.release(released(BALL_A, "p"));
    ui.fake.overlap.release(released(BALL_B, "p"));
    ui.fake.overlap.release(released(BALL_C, "p"));
    timers.advance(RESULT_SHOW_MS * 3);
    await ui.settle();
    expect(winOf(ui.host)).toBe("+2.44 EUR");
    // A later read of the press's last round lands once no result waits.
    ui.fake.change(
      {
        kind: "snapshot",
        snapshot: { ...BALL_C, version: BALL_C.version + 1 },
      },
      "read",
    );
    await ui.settle();
    expect(winOf(ui.host)).toBe("+2.44 EUR");
    // 2.44 paid against 3.00 staked (W-31).
    expect(statusHeading(ui.host)).toBe(m["status.partReturned"]);
  });

  it("ends with a round of no press, or of a later press", () => {
    const totals = createPressTotals();
    const add = (result: RoundResult): void => {
      totals.add(overlapResultOf(result), result.round);
    };
    add(released(BALL_A, "p"));
    add(released(BALL_C, "p"));
    expect(totals.last()?.roundIds).toEqual(["ball-a", "ball-c"]);
    expect(totals.last()?.total.payout.value).toBe("244");
    add(released(ended("next", "194", "€1.94"), "q"));
    expect(totals.last()?.roundIds).toEqual(["next"]);
    add(released(ended("single", "50", "€0.50")));
    expect(totals.last()).toBeUndefined();
  });
});
