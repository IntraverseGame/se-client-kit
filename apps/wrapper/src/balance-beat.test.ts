// W-34: when the bar's balance beats. Only while a round is in play (the round
// the page shows has begun and has neither ended nor shown its result); never
// at idle and never beside a result, even while the shell still holds that
// round for its read (but beside an earlier round's released result it beats
// while a later round plays, W-100). A result whose balance read is still
// pending is told as updating to assistive technology, and stays still.

import { describe, expect, it } from "vitest";

import { mount } from "./fixtures/app.ts";
import { bookRead } from "./fixtures/autoplay-reads.ts";
import { snapshotVector } from "./fixtures/vectors.ts";
import { wired } from "./fixtures/wired.ts";
import { messagesFor } from "./messages.ts";
import { amountText } from "./round-amounts.ts";
import type { RoundCheck, SnapshotInput } from "./round-input.ts";
import type { OverlapView } from "./view-options.ts";

const m = messagesFor("en").messages;

const WON = snapshotVector("book-playback-won-rtp");
const READY: RoundCheck = {
  verdict: "ready",
  outOfSync: false,
  cashOutOffered: false,
};

/** `WON`'s session with its round `starting`: begun, with no result. */
const STARTING: SnapshotInput = (() => {
  const { payout: _payout, ...rest } = WON;
  return { ...rest, status: "starting", version: 3 };
})();

const IDLE: SnapshotInput = { ...STARTING, status: "idle" };

/** Overlapping rounds, one in flight as the shell holds it. */
const IN_FLIGHT: OverlapView = {
  full: false,
  fullForFree: true,
  recent: () => [],
};

/** The bar's balance line for `snapshot`, with its `check` and `overlap`. */
const balanceOf = async (
  snapshot: SnapshotInput,
  check: RoundCheck = READY,
  overlap?: OverlapView,
): Promise<HTMLElement> => {
  const ui = mount();
  ui.app.connect({
    readSnapshot: () => new Promise(() => {}),
    intents: { start: () => {} },
  });
  ui.app.accept({ kind: "snapshot", snapshot, check }, "poll");
  ui.app.overlap(overlap);
  await ui.settle();
  const line = ui.host.querySelector<HTMLElement>(".se-balance .se-field");
  if (line === null) throw new Error("no balance line");
  return line;
};

const beats = (line: HTMLElement): boolean =>
  line.querySelector(".se-beat") !== null;

const toldUpdating = (line: HTMLElement): boolean =>
  line.textContent?.includes(m["label.balanceUpdating"]) === true;

describe("when the balance beats (W-34)", () => {
  it("is plain at idle: no round is in play", async () => {
    const line = await balanceOf(IDLE);
    expect(beats(line)).toBe(false);
    expect(toldUpdating(line)).toBe(false);
  });

  it("beats while the round is in play, the figure being the Snapshot's own", async () => {
    const line = await balanceOf(STARTING);
    expect(line.querySelector(".se-beat")?.textContent).toBe(
      amountText(STARTING.bet.balance),
    );
    expect(toldUpdating(line)).toBe(true);
  });

  it("is plain beside a result the read showed", async () => {
    const line = await balanceOf(WON);
    expect(beats(line)).toBe(false);
    expect(toldUpdating(line)).toBe(false);
  });

  it("stays still beside a result from the start's answer, told as updating until the read lands", async () => {
    const line = await balanceOf(STARTING, { ...READY, early: true });
    expect(beats(line)).toBe(false);
    expect(toldUpdating(line)).toBe(true);
    expect(line.querySelector(".se-field__value")?.textContent).toBe(
      amountText(STARTING.bet.balance),
    );
  });

  it("stays still beside that result in a game of overlapping rounds, though the shell holds the round for its read (W-100)", async () => {
    const line = await balanceOf(
      STARTING,
      { ...READY, early: true },
      IN_FLIGHT,
    );
    expect(beats(line)).toBe(false);
    expect(toldUpdating(line)).toBe(true);
  });

  it("is plain beside a round's result when another round is in flight", async () => {
    expect(beats(await balanceOf(WON, READY, IN_FLIGHT))).toBe(false);
  });

  it("stays still beside the result released for the round it shows, before the page's check has caught up (W-86, W-100)", async () => {
    const line = await balanceOf(STARTING, READY, {
      ...IN_FLIGHT,
      result: {
        roundId: String(STARTING.roundId),
        snapshot: STARTING,
        check: { ...READY, early: true },
      },
    });
    expect(beats(line)).toBe(false);
    expect(toldUpdating(line)).toBe(true);
  });

  it("beats beside the result of an earlier round while a later round plays (W-100)", async () => {
    const line = await balanceOf(STARTING, READY, {
      ...IN_FLIGHT,
      result: {
        roundId: "01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c01",
        snapshot: {
          ...STARTING,
          roundId: "01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c01",
        },
        check: { ...READY, early: true },
      },
    });
    expect(beats(line)).toBe(true);
  });
});

/** Whether the page's balance beats now, from the page itself. */
const pageBeats = (host: HTMLElement): boolean =>
  host.querySelector(".se-balance .se-beat") !== null;

describe("a run of autoplay (W-61)", () => {
  it("beats the balance while it goes on, and is plain again when it ends, on the same Snapshot", async () => {
    const ui = await wired(fake => {
      fake.reads.push(bookRead());
    });
    expect(pageBeats(ui.host)).toBe(false);
    ui.fake.runState({ kind: "running", count: 10, left: 9 });
    expect(pageBeats(ui.host)).toBe(true);
    // The run ends with no new Snapshot: the line is drawn again, not kept.
    ui.fake.runState({ kind: "stopped", reason: "count", started: 10 });
    expect(pageBeats(ui.host)).toBe(false);
  });
});
