// T-25 (W-57, W-58), the round's rows: for each row of W-57's table, whether
// the game frame shows and takes input, the overlay's form and heading, the
// bar's slots, and the controls a player can use. The frame takes input only
// at `active`, in a round the shell holds, with the verdict `ready`; it is
// inert at `idle`, while preparing and checking, while resolving, on every
// result, and in a round the shell does not hold. No row shows a usable start
// or cash-out, or a playable frame, for the round in progress while its
// verdict is not `ready`. The states that stop the round, and the frame rule
// as a pure function, are single-screen-covers.test.ts's. The status slot's tab
// stop is decided with the operator links in place, since they share its row.

import { describe, expect, it } from "vitest";

import { openReceipt } from "./fixtures/app.ts";
import { HELD, readOf, screenAfter, shownOf } from "./fixtures/screen.ts";
import { demoOf, problemVector, snapshotVector } from "./fixtures/vectors.ts";
import { messagesFor } from "./messages.ts";
import type { RoundCheck } from "./round-input.ts";

const m = messagesFor("en").messages;
const CHECKING: RoundCheck = { ...HELD, verdict: "checking" };

/** The round's own controls: the start, "Play again", and the cash-out. */
const ROUND_CONTROLS = [
  m["action.placeBet"],
  m["action.playAgain"],
  m["action.cashOut"],
];

describe("the single screen, a round's rows (T-25)", () => {
  it("loading: no session yet, the cover, nothing usable", () => {
    const shown = shownOf(screenAfter());
    expect(shown).toMatchObject({
      overlay: "cover",
      overlayText: m["status.loading"],
      playable: false,
      status: "",
      controls: [],
    });
  });

  it("idle: the frame shown and inert, the bet and Place bet, the lobby and the deposit", () => {
    const shown = shownOf(screenAfter(readOf("coinflip-idle")));
    expect(shown).toMatchObject({
      frameShown: true,
      playable: false,
      overlay: "none",
      status: m["status.idle"],
      alertIn: "bar",
      alertLine: "",
    });
    expect(shown.controls).toContain(m["action.placeBet"]);
    expect(shown.controls).not.toContain(m["action.playAgain"]);
    expect(shown.controls).toContain(m["action.lobby"]);
    expect(shown.balance).toContain(m["label.balance"]);
  });

  it("demo idle: the badge beside the balance, the rest as idle (W-102)", () => {
    const snapshot = demoOf(snapshotVector("coinflip-idle"));
    const shown = shownOf(screenAfter({ kind: "snapshot", snapshot }));
    expect(shown.balance).toContain(m["demo.badge"]);
    expect(shown.balance).toContain(m["label.balance"]);
    expect(shown.controls).toContain(m["action.placeBet"]);
  });

  it("idle with a typed error: the alert line owns the alert, the start stays", () => {
    const screen = screenAfter(readOf("coinflip-idle"));
    screen.app.accept(
      { kind: "problem", problem: problemVector("problem-insufficient-funds") },
      "poll",
    );
    const shown = shownOf(screen);
    expect(shown.alertIn).toBe("bar");
    expect(shown.alertLine).toContain(m["error.INSUFFICIENT_FUNDS"]);
    expect(shown.controls).toContain(m["action.placeBet"]);
    expect(shown.playable).toBe(false);
  });

  it("the alert line sits above the bar, first in it, and leaves the status slot whole", () => {
    const screen = screenAfter(readOf("coinflip-idle"));
    const bar = screen.host.querySelector(".se-bar");
    const slot = bar?.querySelector(":scope > .se-status-slot");
    const status = slot?.querySelector(":scope > .se-status");
    const lines = bar?.querySelector(":scope > .se-lines");
    const alert = lines?.querySelector(':scope > .se-alert[role="alert"]');
    // The region is there, empty, before any error shows: first in the bar,
    // so it comes first in the reading and tab order, as it is seen first.
    expect(bar?.firstElementChild).toBe(lines);
    expect(lines?.firstElementChild).toBe(alert);
    expect(slot?.querySelector(".se-alert")).toBeNull();
    // The default bar's pills: the receipt ends the ledger pill, before the
    // status slot, which the bet pill follows (W-57).
    expect(
      bar?.querySelector(":scope > .se-ledger > .se-proof-slot:last-child"),
    ).not.toBeNull();
    expect(slot?.previousElementSibling?.classList.contains("se-ledger")).toBe(
      true,
    );
    expect(slot?.nextElementSibling?.classList.contains("se-bet-slot")).toBe(
      true,
    );
    screen.app.accept(
      { kind: "problem", problem: problemVector("problem-insufficient-funds") },
      "poll",
    );
    // The same region takes the error: one alert, out of the status slot.
    expect(screen.host.querySelectorAll('[role="alert"]')).toHaveLength(1);
    expect(bar?.querySelector('[role="alert"]')).toBe(alert);
    expect(alert?.querySelector("#se-alert-heading")).not.toBeNull();
    expect(status?.querySelector("#se-status-heading")?.textContent).toBe(
      m["status.idle"],
    );
  });

  it("starting: the frame shown and inert, no overlay, preparing the round", () => {
    const shown = shownOf(
      screenAfter(readOf("coinflip-starting-bound", CHECKING)),
    );
    expect(shown).toMatchObject({
      frameShown: true,
      playable: false,
      overlay: "none",
      status: m["status.starting"],
    });
    for (const control of ROUND_CONTROLS) {
      expect(shown.controls).not.toContain(control);
    }
  });

  it("active, still checked: the scrim over an inert frame, and no round control", () => {
    const shown = shownOf(screenAfter(readOf("coinflip-active", CHECKING)));
    expect(shown).toMatchObject({
      playable: false,
      overlay: "scrim",
      overlayText: m["detail.verifying"],
      status: m["status.starting"],
      controls: [],
    });
  });

  it("active, ready: the only playable row, with no overlay", () => {
    const shown = shownOf(screenAfter(readOf("coinflip-active", HELD)));
    expect(shown).toMatchObject({
      frameShown: true,
      playable: true,
      overlay: "none",
      status: m["status.active"],
      controls: [],
    });
  });

  it("active, ready, cash-out offered, no cash-out value: Cash out with the multiplier beside it, no amount", () => {
    const screen = screenAfter(
      readOf("cashorcrash-active-row2", { ...HELD, cashOutOffered: true }),
    );
    const shown = shownOf(screen);
    expect(shown.controls).toEqual([m["action.cashOut"]]);
    const control = screen.host.querySelector(".se-controls button");
    expect(control?.textContent).toMatch(/^Cash out ×[\d.]+$/u);
    expect(control?.textContent).not.toContain("€");
  });

  it("a cash-out call in flight makes the frame inert", () => {
    const screen = screenAfter(
      readOf("cashorcrash-active-row2", { ...HELD, cashOutOffered: true }),
    );
    screen.app.callInFlight(true);
    expect(shownOf(screen).playable).toBe(false);
    screen.app.callInFlight(false);
    expect(shownOf(screen).playable).toBe(true);
  });

  it("active, a round the shell does not hold: the cover, an inert frame, an empty bar", () => {
    const shown = shownOf(screenAfter(readOf("coinflip-active")));
    expect(shown).toMatchObject({
      frameShown: true,
      playable: false,
      overlay: "cover",
      overlayText: m["state.notHeld"],
      status: "",
      controls: [],
    });
  });

  it("active, a move not confirmed: inert, its state in the status line, Check again", () => {
    const shown = shownOf(
      screenAfter(readOf("coinflip-active", { ...HELD, unconfirmed: "move" })),
    );
    expect(shown).toMatchObject({
      playable: false,
      overlay: "none",
      status: m["state.moveUnconfirmed"],
      controls: [m["action.checkAgain"]],
    });
  });

  it("resolving: the frame shown and inert, no overlay", () => {
    const shown = shownOf(screenAfter(readOf("coinflip-resolving", HELD)));
    expect(shown).toMatchObject({
      playable: false,
      overlay: "none",
      status: m["status.resolving"],
      controls: [],
    });
  });

  it.each([
    ["coinflip-won", "status.settled"],
    ["coinflip-lost", "status.settled"],
    ["coinflip-canceled", "status.canceled"],
  ] as const)(
    "%s: the frame inert (view only), the result, the round id, and Play again",
    (name, heading) => {
      const screen = screenAfter(readOf(name, HELD));
      const shown = shownOf(screen);
      expect(shown).toMatchObject({
        frameShown: true,
        playable: false,
        overlay: "none",
        status: m[heading],
      });
      expect(shown.controls).toContain(m["action.playAgain"]);
      expect(shown.controls).not.toContain(m["action.placeBet"]);
      // The round id, its copy control, and the verify link: one click away,
      // in the round receipt (W-39, decided by the human, 2026-11-13).
      expect(shown.controls).not.toContain(m["action.copyRoundId"]);
      const panel = openReceipt(screen.host);
      expect(panel?.textContent).toContain(m["label.roundId"]);
      expect(panel?.textContent).toContain(m["action.copyRoundId"]);
      expect(panel?.textContent).toContain(m["action.verify"]);
    },
  );

  it.each([
    ["a connection problem", { kind: "network" } as const],
    [
      "a typed error",
      {
        kind: "problem",
        problem: problemVector("problem-default-code-unavailable"),
      } as const,
    ],
    ["the generic error", { kind: "refused" } as const],
  ])(
    "active, ready, with %s: the frame stays playable and the alert line owns the alert",
    (_, read) => {
      const screen = screenAfter(readOf("coinflip-active", HELD));
      screen.app.accept(read, "poll");
      const shown = shownOf(screen);
      expect(shown.playable).toBe(true);
      expect(shown.overlay).toBe("none");
      expect(shown.alertIn).toBe("bar");
      expect(shown.alertLine).not.toBe("");
    },
  );
});

/** How many links the menu holds (-1 without a menu). */
const menuLinks = (host: HTMLElement): number =>
  host.querySelector(".se-menu .se-links")?.childElementCount ?? -1;

describe("the menu's operator links follow a call in flight (W-49f, RFC-005)", () => {
  it("holds the lobby and the deposit, takes them away while a call is in flight, and gives them back", () => {
    const screen = screenAfter(readOf("coinflip-idle"));
    expect(menuLinks(screen.host)).toBe(2);
    screen.app.callInFlight(true);
    expect(menuLinks(screen.host)).toBe(0);
    screen.app.callInFlight(false);
    expect(menuLinks(screen.host)).toBe(2);
  });
});
