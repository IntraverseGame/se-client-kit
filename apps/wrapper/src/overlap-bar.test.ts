// W-100 (RFC-011 sections B, F, and H), the bar with overlapping book rounds:
// the next bet stays open while a book round plays and waits only while every
// place of the depth is taken; without the capability a round in play keeps
// the locked "Place bet" (W-57, unchanged); a released result shows in the
// status slot with its own receipt and is announced with its short round id; a
// given-up round shows its note; and the menu lists the page's ended rounds,
// each with its verify link, no amount.

import { describe, expect, it } from "vitest";

import {
  alertText,
  liveText,
  mount,
  openReceipt,
  receiptRoundId,
  statusHeading,
} from "./fixtures/app.ts";
import { openMenu } from "./fixtures/delegation-ui.ts";
import { snapshotVector } from "./fixtures/vectors.ts";
import { messagesFor } from "./messages.ts";
import { shortRoundId } from "./round-id-view.ts";
import type { RoundCheck, SnapshotInput } from "./round-input.ts";
import { markRoundsFull } from "./rounds-full.ts";
import {
  betBusy,
  type FreeBetView,
  type OverlapView,
  type ShownGrant,
} from "./view-options.ts";

/** The free-bet switch, on or off, with one grant. */
const freeBetSwitch = (on: boolean): FreeBetView => {
  const grant: ShownGrant = {
    grantId: "grant-1",
    stake: { value: "1", decimals: 0, unit: "EUR", formatted: "€1.00" },
    usesRemaining: 1,
  };
  return { grants: [grant], chosen: grant, on, toggle: noop, choose: noop };
};

const noop = (): void => {};

const m = messagesFor("en").messages;

const WON = snapshotVector("book-playback-won-rtp");
const ROUND_A = "01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c01";
const ROUND_B = "01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c02";

const READY: RoundCheck = {
  verdict: "ready",
  outOfSync: false,
  cashOutOffered: false,
};

/** A book round of `WON`'s session, `starting`, with id `roundId`. */
const starting = (roundId: string): SnapshotInput => {
  const { payout: _payout, ...rest } = WON;
  return { ...rest, roundId, status: "starting", version: 3 };
};

/** The UI showing `snapshot`, its start offered, and `overlap` if any. */
const shown = (snapshot: SnapshotInput, overlap?: OverlapView) => {
  const ui = mount();
  ui.app.connect({
    readSnapshot: () => new Promise(() => {}),
    intents: { start: () => {} },
  });
  ui.app.accept({ kind: "snapshot", snapshot, check: READY }, "poll");
  ui.app.overlap(overlap);
  return ui;
};

/** The receipt's verify link, opening the receipt. */
const verifyLink = (host: HTMLElement): HTMLElement | null =>
  openReceipt(host)?.querySelector("[data-focus-key='verify']") ?? null;

const start = (host: HTMLElement): HTMLButtonElement | null =>
  host.querySelector<HTMLButtonElement>("button.se-start");

const view = (more: Partial<OverlapView> = {}): OverlapView => ({
  full: false,
  fullForFree: false,
  recent: () => [],
  ...more,
});

describe("the next bet with overlapping book rounds (W-100)", () => {
  it("is open while a book round plays", () => {
    const { host } = shown(starting(ROUND_A), view());
    expect(start(host)?.textContent).toContain(m["action.placeBet"]);
    expect(start(host)?.getAttribute("aria-disabled")).toBe("false");
    expect(start(host)?.hasAttribute("aria-busy")).toBe(false);
  });

  it("waits while every place of the depth is taken", () => {
    const { host } = shown(starting(ROUND_A), view({ full: true }));
    expect(start(host)?.getAttribute("aria-disabled")).toBe("true");
    expect(start(host)?.getAttribute("aria-busy")).toBe("true");
  });

  it("waits for a free bet while a round is in flight, as the shell refuses it (W-74, F10)", () => {
    const intents = { start: noop, cashOut: noop, checkAgain: noop };
    const inFlight = view({ fullForFree: true });
    expect(
      betBusy({ intents, overlap: inFlight, freeBet: freeBetSwitch(true) }),
    ).toBe(true);
    // A paid bet still goes beside the round in flight.
    expect(
      betBusy({ intents, overlap: inFlight, freeBet: freeBetSwitch(false) }),
    ).toBe(false);
  });

  it("redraws the start control when only the free-bet rule changes (W-74)", async () => {
    const ui = mount();
    ui.app.connect({
      readSnapshot: () => new Promise(() => {}),
      readGrants: () => Promise.resolve([freeBetSwitch(true).chosen]),
      intents: { start: noop },
    });
    ui.app.accept(
      { kind: "snapshot", snapshot: starting(ROUND_A), check: READY },
      "poll",
    );
    ui.app.overlap(view());
    await ui.settle();
    ui.host.querySelector<HTMLButtonElement>('[role="switch"]')?.click();
    await ui.settle();
    expect(start(ui.host)?.getAttribute("aria-disabled")).toBe("false");
    // A round is now in flight: the free bet waits, though `full` is unchanged.
    ui.app.overlap(view({ fullForFree: true }));
    expect(start(ui.host)?.getAttribute("aria-busy")).toBe("true");
  });

  it("stays locked while a round plays, without the capability (W-57)", () => {
    const { host } = shown(starting(ROUND_A));
    expect(start(host)?.getAttribute("aria-busy")).toBe("true");
  });
});

describe("a released result (W-100, RFC-011 section F)", () => {
  it("shows in the status slot with its own receipt, announced with its id", () => {
    const result = { ...WON, roundId: ROUND_A };
    const { host } = shown(
      starting(ROUND_B),
      view({
        result: {
          roundId: ROUND_A,
          snapshot: result,
          check: { ...READY, bet: { value: "100", unit: "EUR" } },
        },
      }),
    );
    expect(statusHeading(host)).toBe(m["status.won"]);
    expect(liveText(host)).toContain(shortRoundId(ROUND_A));
    expect(receiptRoundId(host)).toBe(ROUND_A);
  });

  it("offers its round id and verify link at once, also for a result from its start's answer (RFC-011 section H)", () => {
    const { host } = shown(
      starting(ROUND_B),
      view({
        result: {
          roundId: ROUND_A,
          snapshot: { ...WON, roundId: ROUND_A },
          check: { ...READY, bet: { value: "100", unit: "EUR" }, early: true },
        },
      }),
    );
    expect(statusHeading(host)).toBe(m["status.won"]);
    expect(receiptRoundId(host)).toBe(ROUND_A);
    expect(verifyLink(host)).not.toBeNull();
  });

  it("shows a round the engine refused as late as canceled, with W-86's line, its receipt, and its id announced (W-86)", () => {
    const { host } = shown(
      starting(ROUND_B),
      view({
        result: {
          roundId: ROUND_A,
          snapshot: { ...starting(ROUND_A), status: "canceled" },
          check: {
            ...READY,
            early: true,
            seeded: {
              ruleSet: "player-seed",
              kind: "book",
              stage: "refused",
              refusal: "late",
              revealChecked: false,
            },
          },
          refusedLate: true,
        },
      }),
    );
    expect(statusHeading(host)).toBe(m["status.canceled"]);
    expect(host.textContent).toContain(m["round.refusedLate"]);
    expect(receiptRoundId(host)).toBe(ROUND_A);
    expect(verifyLink(host)).not.toBeNull();
    expect(liveText(host)).toBe(
      `${m["status.canceled"]}. ${m["round.refusedLate"]} ${m["announce.round"]} ${shortRoundId(ROUND_A)}.`,
    );
  });

  it("shows a given-up round as canceled, with its note, and announces both, not as a result", () => {
    const { host } = shown(
      starting(ROUND_B),
      view({
        result: {
          roundId: ROUND_A,
          snapshot: { ...starting(ROUND_A), status: "canceled" },
          check: READY,
          givenUp: true,
        },
      }),
    );
    expect(statusHeading(host)).toBe(m["status.canceled"]);
    expect(host.textContent).toContain(m["detail.givenUp"]);
    expect(liveText(host)).toBe(
      `${m["status.canceled"]}. ${m["detail.givenUp"]} ${m["announce.round"]} ${shortRoundId(ROUND_A)}.`,
    );
    expect(liveText(host)).not.toContain(m["announce.roundResult"]);
  });
});

describe("the menu's recent rounds (W-100, RFC-011 section H)", () => {
  it("lists each ended round's short id with its verify link, no amount", () => {
    const { host } = shown(
      starting(ROUND_B),
      view({ recent: () => [ROUND_A] }),
    );
    const panel = openMenu(host);
    const section = panel.querySelector(".se-recent");
    expect(section?.textContent).toContain(m["menu.recentRounds"]);
    expect(section?.querySelector(".se-recent__id")?.textContent).toBe(
      shortRoundId(ROUND_A),
    );
    const link = section?.querySelector("a");
    expect(link?.getAttribute("href")).toContain(`/rounds/${ROUND_A}`);
    expect(section?.textContent).not.toContain("€");
  });

  it("gives each row the copy control of its full round id (W-39)", async () => {
    const ui = shown(starting(ROUND_B), view({ recent: () => [ROUND_A] }));
    const row = openMenu(ui.host).querySelector(".se-recent__list li");
    const copy = row?.querySelector<HTMLButtonElement>("button.se-copy");
    // The row's own id, not its place in the list (a round that ends shifts it).
    const described = String(copy?.getAttribute("aria-describedby"));
    expect(described).toBe(`se-recent-${ROUND_A}`);
    expect(row?.querySelector(`#${described}`)?.textContent).toBe(
      shortRoundId(ROUND_A),
    );
    copy?.click();
    await Promise.resolve();
    expect(ui.copied).toEqual([ROUND_A]);
  });

  it("is not in the menu without the capability", () => {
    const { host } = shown(starting(ROUND_B));
    expect(openMenu(host).querySelector(".se-recent")).toBeNull();
  });
});

describe("the rounds-full notice (W-100, RFC-011 section E)", () => {
  it("stays while the rounds in flight are read, worded as the page's own", () => {
    const ui = shown(starting(ROUND_A), view({ full: true }));
    const problem = { code: "ROUND_ACTIVE", retryable: false };
    markRoundsFull(problem);
    ui.app.accept({ kind: "problem", problem }, "player");
    expect(alertText(ui.host)).toContain(m["error.roundsFull"]);
    ui.app.accept(
      {
        kind: "snapshot",
        snapshot: { ...starting(ROUND_A), version: 4 },
        check: READY,
      },
      "poll",
    );
    expect(alertText(ui.host)).toContain(m["error.roundsFull"]);
  });
});
