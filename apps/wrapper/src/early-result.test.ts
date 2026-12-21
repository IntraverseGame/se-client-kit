// T-65, T-66, the Wrapper's half (W-86, W-34, W-39, W-59): a book round whose
// result came from its start's answer. The start's answer is the round's
// `starting` Snapshot, and the shell's `over()` and `result` say the round is
// over: the result shows at once with the next bet enabled, no poll starts,
// the balance shows as updating, and the round id waits for the read. When
// the shell's own read lands (`onChange`, source `read`) the read's balance
// shows, and no focus moves. The session is a scripted stand-in.

import { describe, expect, it } from "vitest";

import {
  allText,
  buttonNamed,
  coverHeading,
  receiptRoundId,
  statusHeading,
} from "./fixtures/app.ts";
import { snapshotRead, validSnapshot } from "./fixtures/fake-session.ts";
import { round, wired } from "./fixtures/wired.ts";
import { messagesFor } from "./messages.ts";
import { amountText } from "./round-amounts.ts";

const m = messagesFor("en").messages;

const STARTING = validSnapshot("book-lifecycle-starting-funded");
const WON = validSnapshot("book-lifecycle-won");
const ROUND_ID = STARTING.roundId ?? "";
const NEXT_ROUND_ID = "01927c61-4d5e-7f6a-9b7c-8d9e0f1a2b3d";
const PAYOUT = {
  value: "200",
  decimals: 2,
  unit: "EUR",
  formatted: "€2.00",
};

const bookSeeded = (revealChecked: boolean) => ({
  ruleSet: "player-seed" as const,
  kind: "book" as const,
  stage: "started" as const,
  revealChecked,
});

/** The shell's state once the answer gave the result (W-86). */
const early = (payout = PAYOUT) =>
  round({
    roundId: ROUND_ID,
    bet: { value: "100", unit: "EUR" },
    over: true,
    result: {
      status: payout.value === "0" ? "lost" : "won",
      payout,
    },
    seeded: bookSeeded(false),
  });

/** A book session at `idle` whose start is answered early. */
const startedEarly = async (payout = PAYOUT) => {
  const ui = await wired(fake => {
    fake.reads.push(snapshotRead("book-lifecycle-idle"));
    fake.answerStart(snapshotRead("book-lifecycle-starting-funded"));
  });
  ui.fake.setRound(early(payout));
  buttonNamed(ui.host, m["action.placeBet"])?.click();
  await ui.settle();
  return ui;
};

const balanceText = (host: HTMLElement): string =>
  host.querySelector(".se-balance")?.textContent ?? "";

/** The balance's figure while it beats, as a round in play shows it. */
const beating = (host: HTMLElement): Element | null =>
  host.querySelector(".se-balance .se-beat");

/** The balance's figure, beating or not. */
const figure = (host: HTMLElement): string | null | undefined =>
  host.querySelector(".se-balance .se-field__value")?.textContent;

describe("a book round's result from its start's answer (W-86)", () => {
  it("shows the result and enables the next bet before any read", async () => {
    const ui = await startedEarly();
    const served = ui.fake.served();
    expect(statusHeading(ui.host)).toBe(m["status.won"]);
    expect(allText(ui.host)).toContain(amountText(PAYOUT));
    const again = buttonNamed(ui.host, m["action.playAgain"]);
    expect(again).toBeDefined();
    expect(again?.disabled).toBe(false);
    // The result heading takes the focus: the player's own start led to it.
    expect(document.activeElement?.textContent).toBe(m["status.won"]);
    // No poll is started for the shell's read (W-35).
    await ui.step(5_000);
    expect(ui.fake.served()).toBe(served);
  });

  it("shows no early result for a game that declared reveal: the bar waits for the read (W-101)", async () => {
    const ui = await wired(fake => {
      fake.reads.push(snapshotRead("book-lifecycle-idle"));
      fake.answerStart(snapshotRead("book-lifecycle-starting-funded"));
    });
    ui.fake.mounts[0]?.onCapabilities?.(["reveal"]);
    ui.fake.setRound(early());
    buttonNamed(ui.host, m["action.placeBet"])?.click();
    await ui.settle();
    expect(statusHeading(ui.host)).toBe(m["status.starting"]);
    expect(allText(ui.host)).not.toContain(amountText(PAYOUT));
  });

  it("shows the early result again once a reveal game turns out incompatible (W-101)", async () => {
    const ui = await wired(fake => {
      fake.reads.push(snapshotRead("book-lifecycle-idle"));
      fake.answerStart(snapshotRead("book-lifecycle-starting-funded"));
    });
    ui.fake.mounts[0]?.onCapabilities?.(["reveal"]);
    ui.fake.setRound(early());
    buttonNamed(ui.host, m["action.placeBet"])?.click();
    await ui.settle();
    expect(ui.app.state().snapshot?.status).toBe(STARTING.status);
    // The game's `hello` was fine; it fails later, and the next read of the
    // round shows its result from the start's answer.
    ui.fake.mounts[0]?.onIncompatible();
    ui.fake.change(snapshotRead("book-lifecycle-starting-funded"));
    await ui.settle();
    expect(ui.app.state().snapshot?.status).toBe(WON.status);
  });

  it("words a payout of 0 as a loss (W-31)", async () => {
    const ui = await startedEarly({
      ...PAYOUT,
      value: "0",
      formatted: "€0.00",
    });
    expect(statusHeading(ui.host)).toBe(m["status.lost"]);
  });

  it("shows the latest balance read, still and told as updating, with no derived amount (W-34)", async () => {
    const ui = await startedEarly();
    // The figure is the Snapshot's own, as it was read: the Wrapper works out
    // none, not the stake taken and not the payout added. No round is in play,
    // so nothing beats.
    expect(figure(ui.host)).toBe(amountText(STARTING.bet.balance));
    expect(beating(ui.host)).toBeNull();
    expect(balanceText(ui.host)).not.toContain(amountText(WON.bet.balance));
    // The word is for assistive technology only, in text of its own.
    expect(
      ui.host.querySelector(".se-balance .se-visually-hidden")?.textContent,
    ).toContain(m["label.balanceUpdating"]);
    expect(balanceText(ui.host)).not.toContain("Updating…");
  });

  it("keeps the round id and the verify link back, and the receipt checking (W-39, W-59)", async () => {
    const ui = await startedEarly();
    expect(receiptRoundId(ui.host)).toBeUndefined();
    expect(ui.host.querySelector(".se-receipt")?.textContent).toContain(
      m["receipt.checking"],
    );
  });

  it("shows the read's balance and the round id once the shell's read lands, moving no focus", async () => {
    const ui = await startedEarly();
    expect(document.activeElement?.id).toBe("se-status-heading");
    ui.fake.setRound(
      round({
        roundId: ROUND_ID,
        bet: { value: "100", unit: "EUR" },
        over: true,
        seeded: bookSeeded(true),
      }),
    );
    ui.fake.change(snapshotRead("book-lifecycle-won"), "read");
    await ui.settle();
    expect(statusHeading(ui.host)).toBe(m["status.won"]);
    expect(balanceText(ui.host)).toContain(amountText(WON.bet.balance));
    expect(beating(ui.host)).toBeNull();
    expect(receiptRoundId(ui.host)).toBe(ROUND_ID);
    // A read moves no focus (W-46): no heading or control takes it. The
    // status heading is redrawn, as on any poll, so the focus it held falls
    // to the body (an open question of this fix).
    expect(document.activeElement).toBe(document.body);
  });

  it("shows a result that came after the start was answered, at the read's version (W-84, W-86)", async () => {
    const ui = await wired(fake => {
      fake.reads.push(snapshotRead("book-lifecycle-idle"));
      fake.answerStart(snapshotRead("book-lifecycle-starting-funded"));
    });
    ui.fake.setRound(
      round({
        roundId: ROUND_ID,
        bet: { value: "100", unit: "EUR" },
        seeded: bookSeeded(false),
      }),
    );
    buttonNamed(ui.host, m["action.placeBet"])?.click();
    await ui.settle();
    expect(statusHeading(ui.host)).toBe(m["status.starting"]);
    // The round is in play: the balance beats.
    expect(beating(ui.host)?.textContent).toBe(
      amountText(STARTING.bet.balance),
    );
    // The commitment came late: the shell's result comes with no newer
    // Snapshot, at the version the page already shows.
    ui.fake.setRound(early());
    ui.fake.change(snapshotRead("book-lifecycle-starting-funded"), "read");
    await ui.settle();
    expect(statusHeading(ui.host)).toBe(m["status.won"]);
    expect(buttonNamed(ui.host, m["action.playAgain"])?.disabled).toBe(false);
    // The result is shown: the beat stops, the figure stays, told as updating.
    expect(beating(ui.host)).toBeNull();
    expect(figure(ui.host)).toBe(amountText(STARTING.bet.balance));
    expect(balanceText(ui.host)).toContain(m["label.balanceUpdating"]);
    expect(receiptRoundId(ui.host)).toBeUndefined();
  });

  it("keeps the round id back once the shell holds the next round, until a read shows the round over (W-39)", async () => {
    const ui = await startedEarly();
    ui.fake.setRound(round({ roundId: NEXT_ROUND_ID }));
    // A read of the ended round that does not show it over, with no check:
    // the shell holds the next round.
    ui.fake.change(
      {
        kind: "snapshot",
        snapshot: { ...STARTING, version: STARTING.version + 1 },
      },
      "read",
    );
    await ui.settle();
    expect(receiptRoundId(ui.host)).toBeUndefined();
    ui.fake.change(snapshotRead("book-lifecycle-won"), "read");
    await ui.settle();
    expect(receiptRoundId(ui.host)).toBe(ROUND_ID);
  });

  it("shows the failed-round state of a round that failed once the next one started (W-87, W-88)", async () => {
    const ui = await startedEarly();
    ui.fake.setRound(round({ roundId: NEXT_ROUND_ID }));
    ui.fake.roundFailed({
      roundId: ROUND_ID,
      failure: { check: "agreement", reason: "draw-index" },
    });
    await ui.settle();
    expect(coverHeading(ui.host)).toBe(m["state.roundFailed"]);
    expect(allText(ui.host)).toContain(
      `${m["state.failedBy"]} agreement: draw-index`,
    );
    // The verify link is the failed round's, not the next one's.
    const link = ui.host.querySelector<HTMLAnchorElement>(
      "a[data-focus-key=verify]",
    );
    expect(link?.getAttribute("href")).toContain(ROUND_ID);
    expect(ui.app.state().failedRound?.roundId).toBe(ROUND_ID);
  });
});
