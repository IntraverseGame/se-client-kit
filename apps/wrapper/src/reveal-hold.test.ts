// The bar while a `reveal` game reveals a result (W-38, W-57, W-101): the
// shell's reveal hold names the rounds, and while a held result is shown the
// bar reads
// "Revealing" with no result, no payout, and no balance, its next bet in place
// but busy; the result, the balance, and the next bet show once the hold
// ends. A result of another round, or a blocking state, is not held; and focus
// that the player's own action would have moved to the result heading moves
// there when the reveal ends (W-46).

import { describe, expect, it } from "vitest";

import { allText, mount, statusHeading } from "./fixtures/app.ts";
import { snapshotVector } from "./fixtures/vectors.ts";
import { messagesFor } from "./messages.ts";
import { amountText } from "./round-amounts.ts";
import type { RoundCheck, SnapshotInput } from "./round-input.ts";

const m = messagesFor("en").messages;

const WON = snapshotVector("book-playback-won-rtp");
const OTHER_ROUND = "01927c5e-8b3a-7f21-9c4d-000000000001";

const READY: RoundCheck = {
  verdict: "ready",
  outOfSync: false,
  cashOutOffered: false,
};

const won = (version = 3): SnapshotInput => ({ ...WON, version });

/** The balance while the round plays, before its result is paid. */
const BEFORE = { ...WON.bet.balance, value: "9900", formatted: "€99.00" };

const starting = (version = 2): SnapshotInput => {
  const { payout: _payout, ...rest } = WON;
  return {
    ...rest,
    bet: { ...WON.bet, balance: BEFORE },
    status: "starting",
    version,
  };
};

/** The balance line's figure, as the eye reads it. */
const balanceValue = (ui: ReturnType<typeof mount>): Element | null =>
  ui.host.querySelector(".se-balance .se-field__value");

/** The next bet's stepper, shown beside a result (W-31). */
const stepper = (ui: ReturnType<typeof mount>): Element | null =>
  ui.host.querySelector('[role="spinbutton"]');

const roundOf = (snapshot: SnapshotInput): string => {
  if (snapshot.roundId === undefined) throw new Error("no round id");
  return snapshot.roundId;
};

it.each(["split", "vertical", "vertical-overlay"])(
  "keeps the %s reveal indicator without a second note",
  controller => {
    const ui = mount();
    ui.app.gameAwaited();
    ui.app.gameCapable(["inset"], { controller });
    ui.app.accept(
      { kind: "snapshot", snapshot: starting(), check: READY },
      "poll",
    );
    ui.app.gameRevealing([roundOf(WON)]);
    ui.app.accept({ kind: "snapshot", snapshot: won(), check: READY }, "poll");
    expect(statusHeading(ui.host)).toBe(m["status.revealing"]);
    expect(
      ui.host.querySelector(".se-status .se-icon--progress"),
    ).not.toBeNull();
    expect(allText(ui.host)).not.toContain(m["detail.revealing"]);
  },
);

describe("the bar during a reveal (W-38, W-57)", () => {
  it("holds the result, the balance, and the next bet until the reveal ends", () => {
    const ui = mount();
    ui.app.accept(
      { kind: "snapshot", snapshot: starting(), check: READY },
      "poll",
    );
    ui.app.gameRevealing([roundOf(WON)]);
    ui.app.accept({ kind: "snapshot", snapshot: won(), check: READY }, "poll");
    expect(statusHeading(ui.host)).toBe(m["status.revealing"]);
    expect(allText(ui.host)).toContain(m["detail.revealing"]);
    expect(allText(ui.host)).not.toContain("€1.94");
    expect(allText(ui.host)).not.toContain(amountText(WON.bet.balance));
    // The figure from before the result, beating as while the round played;
    // "updating" is told to assistive technology only, never shown (W-101).
    expect(balanceValue(ui)?.textContent).toBe(amountText(BEFORE));
    expect(balanceValue(ui)?.classList.contains("se-beat")).toBe(true);
    expect(balanceValue(ui)?.textContent).not.toContain(
      m["label.balanceUpdating"],
    );
    expect(stepper(ui)?.getAttribute("aria-disabled")).toBe("true");

    ui.app.gameRevealing([]);
    expect(statusHeading(ui.host)).not.toBe(m["status.revealing"]);
    expect(allText(ui.host)).toContain(amountText(WON.bet.balance));
    expect(stepper(ui)?.getAttribute("aria-disabled")).toBe("false");
  });

  it("holds a result until its own round is released, with rounds in flight together", () => {
    const ui = mount();
    ui.app.gameRevealing([OTHER_ROUND, roundOf(WON)]);
    ui.app.accept({ kind: "snapshot", snapshot: won(), check: READY }, "poll");
    expect(statusHeading(ui.host)).toBe(m["status.revealing"]);
    // Another round's release leaves this one held.
    ui.app.gameRevealing([roundOf(WON)]);
    expect(statusHeading(ui.host)).toBe(m["status.revealing"]);
    expect(allText(ui.host)).not.toContain(amountText(WON.bet.balance));
    ui.app.gameRevealing([]);
    expect(statusHeading(ui.host)).not.toBe(m["status.revealing"]);
    expect(allText(ui.host)).toContain(amountText(WON.bet.balance));
  });

  it("does not hold a result of another round", () => {
    const ui = mount();
    ui.app.gameRevealing([OTHER_ROUND]);
    ui.app.accept({ kind: "snapshot", snapshot: won(), check: READY }, "poll");
    expect(statusHeading(ui.host)).not.toBe(m["status.revealing"]);
    expect(stepper(ui)).not.toBeNull();
  });

  it("does not hold a round that is not over", () => {
    const ui = mount();
    ui.app.gameRevealing([roundOf(WON)]);
    ui.app.accept(
      { kind: "snapshot", snapshot: starting(), check: READY },
      "poll",
    );
    expect(statusHeading(ui.host)).toBe(m["status.starting"]);
  });

  it("lets a blocking state show over a held result", () => {
    const ui = mount();
    ui.app.gameRevealing([roundOf(WON)]);
    ui.app.accept({ kind: "snapshot", snapshot: won(), check: READY }, "poll");
    ui.app.block("other-tab");
    expect(statusHeading(ui.host)).not.toBe(m["status.revealing"]);
  });

  it("moves the focus the player's action called for to the result once the reveal ends", () => {
    const ui = mount();
    ui.app.accept(
      { kind: "snapshot", snapshot: starting(), check: READY },
      "poll",
    );
    ui.app.gameRevealing([roundOf(WON)]);
    ui.app.accept(
      { kind: "snapshot", snapshot: won(), check: READY },
      "player",
    );
    const heading = (): HTMLElement | null =>
      ui.host.querySelector<HTMLElement>("#se-status-heading");
    expect(document.activeElement).not.toBe(heading());
    ui.app.gameRevealing([]);
    expect(document.activeElement).toBe(heading());
  });
});
