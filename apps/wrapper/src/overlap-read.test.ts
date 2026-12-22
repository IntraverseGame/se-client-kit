// W-100 (RFC-011 sections D and F), what the bar shows of a read and of a
// released result with overlapping book rounds: a read of a round whose result
// waits behind an earlier one comes from the shell as that round's copy before
// it ended, so the bar never shows that result ahead of the earlier one, and
// shows each result once, in bet order; a round that ended at its receipt with
// no result shows as "Round over" with its note, no amount, the balance
// updating, and its round id and verify link under a chip that checks nothing.

import type {
  RoundResult,
  RoundState,
  ValidSnapshotV2,
} from "@intraverse/se-client-shell";
import { describe, expect, it } from "vitest";

import {
  amountShown,
  liveText,
  receiptRoundId,
  statusHeading,
} from "./fixtures/app.ts";
import { validSnapshot } from "./fixtures/fake-session.ts";
import { manualTimers } from "./fixtures/manual-timers.ts";
import { wired } from "./fixtures/wired.ts";
import { messagesFor } from "./messages.ts";
import { RESULT_SHOW_MS } from "./overlap-wiring.ts";
import { shortRoundId } from "./round-id-view.ts";
import { overlapResultOf } from "./session-read.ts";

const m = messagesFor("en").messages;

const WON = validSnapshot("book-playback-won-rtp");
const ROUND_A = "01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c01";
const ROUND_B = "01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c02";

/** What the live region says of a round that ended at its receipt. */
const spoken = (roundId: string): string =>
  `${m["status.endedAtReceipt"]}. ${m["detail.endedAtReceipt"]} ${m["announce.round"]} ${shortRoundId(roundId)}.`;

const balanceText = (host: HTMLElement): string =>
  host.querySelector(".se-balance")?.textContent ?? "";

const noteText = (host: HTMLElement): string =>
  host.querySelector(".se-note")?.textContent ?? "";

/** The kind of the round receipt's chip (fairness.ts). */
const chipKind = (host: HTMLElement): string | undefined =>
  host.querySelector<HTMLElement>(".se-receipt")?.dataset["kind"];

/** `WON` as round `roundId`'s. */
const wonOf = (roundId: string): ValidSnapshotV2 =>
  Object.assign(structuredClone(WON), { roundId });

/** Round `roundId` before it ended: `starting`, with no payout. */
const startingOf = (roundId: string): ValidSnapshotV2 => {
  const { payout: _payout, ...rest } = wonOf(roundId);
  return { ...rest, status: "starting" } as ValidSnapshotV2;
};

/** `snapshot` with another balance, so a figure names the Snapshot it came from. */
const withBalance = (
  snapshot: ValidSnapshotV2,
  balance: { readonly value: string; readonly formatted: string },
): ValidSnapshotV2 => ({
  ...snapshot,
  bet: { ...snapshot.bet, balance: { ...snapshot.bet.balance, ...balance } },
});

const roundOf = (
  roundId: string,
  more: Partial<RoundState> = {},
): RoundState => ({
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
  ...more,
});

const released = (roundId: string): RoundResult => ({
  round: roundOf(roundId),
  snapshot: wonOf(roundId),
});

describe("a read of a round whose result waits (W-100, RFC-011 section F)", () => {
  it("B's read lands ended while A is unreleased: the bar shows A's result, then B's, each once", async () => {
    const timers = manualTimers();
    const ui = await wired(
      fake => {
        fake.overlap.setDepth(8);
        fake.reads.push({ kind: "snapshot", snapshot: startingOf(ROUND_B) });
        // As the shell gives it: B's result is withheld until released.
        fake.setRound(roundOf(ROUND_B));
      },
      { timers },
    );
    const { fake, host } = ui;
    // B's read showed it won; the shell hands the UI B's copy before it ended.
    fake.change({ kind: "snapshot", snapshot: startingOf(ROUND_B) }, "read");
    await ui.settle();
    expect(statusHeading(host)).not.toBe(m["status.won"]);
    expect(liveText(host)).not.toContain(shortRoundId(ROUND_B));
    // A's result is released, then B's: in bet order.
    fake.overlap.release(released(ROUND_A));
    fake.overlap.release(released(ROUND_B));
    await ui.settle();
    expect(statusHeading(host)).toBe(m["status.won"]);
    expect(receiptRoundId(host)).toBe(ROUND_A);
    timers.advance(RESULT_SHOW_MS);
    await ui.settle();
    expect(receiptRoundId(host)).toBe(ROUND_B);
    expect(fake.overlap.shown).toEqual([ROUND_A, ROUND_B]);
    // No result waits: the bar shows B's last state, not its result again.
    timers.advance(RESULT_SHOW_MS);
    await ui.settle();
    expect(statusHeading(host)).not.toBe(m["status.won"]);
  });
});

describe("a round that ended at its receipt (W-100, RFC-011 section D)", () => {
  it("keeps its real status and no amount, marked as ended at its receipt", () => {
    const shown = overlapResultOf({
      round: roundOf(ROUND_A, { over: false, endedAtReceipt: true }),
      snapshot: startingOf(ROUND_A),
    });
    expect(shown.roundId).toBe(ROUND_A);
    expect(shown.endedAtReceipt).toBe(true);
    expect(shown.snapshot.status).toBe("starting");
    expect(shown.snapshot.payout).toBeUndefined();
    expect(shown.check.early).toBe(true);
    expect(shown.givenUp).toBeUndefined();
  });

  it('is shown as "Round over" with its note, no amount, the balance updating, and the verify link', async () => {
    const timers = manualTimers();
    // The newest round's Snapshot has its own balance: the figure shown must be
    // that one, not the ended round's open Snapshot's.
    const newest = withBalance(startingOf(ROUND_B), {
      value: "7700",
      formatted: "€77.00",
    });
    const ui = await wired(
      fake => {
        fake.overlap.setDepth(8);
        fake.reads.push({ kind: "snapshot", snapshot: newest });
        fake.setRound(roundOf(ROUND_B, { over: false }));
      },
      { timers },
    );
    const { fake, host } = ui;
    fake.overlap.release({
      round: roundOf(ROUND_A, { over: false, endedAtReceipt: true }),
      snapshot: startingOf(ROUND_A),
    });
    await ui.settle();
    expect(statusHeading(host)).toBe(m["status.endedAtReceipt"]);
    expect(noteText(host)).toContain(m["detail.endedAtReceipt"]);
    expect(host.querySelector("#se-result-payout")).toBeNull();
    // The balance is the latest figure the page read (the newest round's
    // Snapshot), beating while that round is in play, and told as updating to
    // assistive technology.
    expect(host.querySelector(".se-balance .se-beat")?.textContent).toBe(
      amountShown(newest.bet.balance),
    );
    expect(balanceText(host)).not.toContain(
      amountShown(startingOf(ROUND_A).bet.balance),
    );
    expect(balanceText(host)).toContain(m["label.balanceUpdating"]);
    // Not being checked here: how rounds are checked, with its receipt.
    expect(chipKind(host)).toBe("how");
    expect(receiptRoundId(host)).toBe(ROUND_A);
    // Announced with its heading and note, never as a result of the round.
    expect(liveText(host)).toBe(
      `${m["status.endedAtReceipt"]}. ${m["detail.endedAtReceipt"]} ${m["announce.round"]} ${shortRoundId(ROUND_A)}.`,
    );
    expect(liveText(host)).not.toContain(m["announce.roundResult"]);
    expect(fake.overlap.shown).toEqual([ROUND_A]);
  });

  it("two in a row are each announced, with their own short round id", async () => {
    const timers = manualTimers();
    const ui = await wired(
      fake => {
        fake.overlap.setDepth(8);
        fake.reads.push({ kind: "snapshot", snapshot: startingOf(ROUND_B) });
        fake.setRound(roundOf(ROUND_B, { over: false }));
      },
      { timers },
    );
    const { fake, host } = ui;
    const endedAtReceipt = { over: false, endedAtReceipt: true } as const;
    fake.overlap.release({
      round: roundOf(ROUND_A, endedAtReceipt),
      snapshot: startingOf(ROUND_A),
    });
    fake.overlap.release({
      round: roundOf(ROUND_B, endedAtReceipt),
      snapshot: startingOf(ROUND_B),
    });
    await ui.settle();
    expect(liveText(host)).toBe(spoken(ROUND_A));
    timers.advance(RESULT_SHOW_MS);
    await ui.settle();
    expect(liveText(host)).toBe(spoken(ROUND_B));
    expect(fake.overlap.shown).toEqual([ROUND_A, ROUND_B]);
  });
});

/** Wires a session whose newest round is B, then releases round A as given. */
const releasedA = async (
  extra: Partial<RoundState>,
  snapshot: ValidSnapshotV2 = startingOf(ROUND_A),
): Promise<Awaited<ReturnType<typeof wired>>> => {
  const ui = await wired(
    fake => {
      fake.overlap.setDepth(8);
      fake.reads.push({ kind: "snapshot", snapshot: startingOf(ROUND_B) });
      fake.setRound(roundOf(ROUND_B, { over: false }));
    },
    { timers: manualTimers() },
  );
  ui.fake.overlap.release({
    round: roundOf(ROUND_A, { over: false, ...extra }),
    snapshot,
  });
  await ui.settle();
  return ui;
};

const refusedSeed = {
  ruleSet: "player-seed",
  kind: "book",
  stage: "refused",
  refusal: "late",
  revealChecked: false,
} as const;

describe("a round refused as late (W-86, W-100, RFC-011 section F)", () => {
  it.each([
    ["its signed receipt says late", { result: 2, receivedAt: 1 }],
    [
      "its receipt says not open after the deadline",
      { result: 5, receivedAt: 9 },
    ],
  ] as const)(
    "%s: released in bet order as canceled, with W-86's line, its verify link, and the balance updating",
    async (_, receipt) => {
      const { fake, host } = await releasedA({
        seeded: { ...refusedSeed, receipt },
      });
      expect(fake.overlap.shown).toEqual([ROUND_A]);
      expect(statusHeading(host)).toBe(m["status.canceled"]);
      expect(noteText(host)).toContain(m["round.refusedLate"]);
      expect(balanceText(host)).toContain(m["label.balanceUpdating"]);
      expect(receiptRoundId(host)).toBe(ROUND_A);
      expect(liveText(host)).toContain(shortRoundId(ROUND_A));
    },
  );

  it('its start deadline passed with no receipt, the newest\'s read showing the session idle: "Round over", no refund line (decision 21)', async () => {
    const { host } = await releasedA({
      seeded: refusedSeed,
      endedAtReceipt: true,
    });
    expect(statusHeading(host)).toBe(m["status.endedAtReceipt"]);
    expect(noteText(host)).not.toContain(m["round.refusedLate"]);
  });

  it("its start deadline passed with no receipt, a read showing it over: its result, no refund claimed (decision 21)", async () => {
    const { host } = await releasedA(
      { seeded: refusedSeed, over: true },
      wonOf(ROUND_A),
    );
    expect(statusHeading(host)).toBe(m["status.won"]);
    expect(noteText(host)).not.toContain(m["round.refusedLate"]);
  });

  it("its start deadline passed with no receipt, not the newest: decision 19's state, no refund claimed", async () => {
    const { fake, host } = await releasedA({
      seeded: refusedSeed,
      endedAtReceipt: true,
    });
    expect(fake.overlap.shown).toEqual([ROUND_A]);
    expect(statusHeading(host)).toBe(m["status.endedAtReceipt"]);
    expect(noteText(host)).toContain(m["detail.endedAtReceipt"]);
    expect(noteText(host)).not.toContain(m["round.refusedLate"]);
    expect(host.querySelector("#se-result-payout")).toBeNull();
    expect(balanceText(host)).toContain(m["label.balanceUpdating"]);
    expect(receiptRoundId(host)).toBe(ROUND_A);
    expect(liveText(host)).toBe(spoken(ROUND_A));
  });
});
