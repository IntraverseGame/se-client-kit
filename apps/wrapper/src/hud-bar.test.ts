// What a granted game's hidden bar leaves (W-108): the menu's items (the
// balance, Cash out, Stop autoplay, the free-bet picker, W-112), the statuses
// that still show as toasts by `toasts` mode, and when the frame takes input
// (W-109). Cash out stays in the menu under the SDK gate's cover (W-110).

import { describe, expect, it } from "vitest";

import { toastShown } from "./bar-state.ts";
import { snapshotVector } from "./fixtures/vectors.ts";
import { type HudView, hudMenuOf } from "./hud-bar.ts";
import { messagesFor } from "./messages.ts";
import type { RoundCheck } from "./round-input.ts";
import { hudLive, stagePlan } from "./stage-plan.ts";
import type { FreeBetView, ViewOptions } from "./view-options.ts";
import { initialState, type WrapperState } from "./wrapper-state.ts";

const m = messagesFor("en").messages;
const idle = snapshotVector("coinflip-idle");
const active = snapshotVector("coinflip-active");
const HUD: HudView = { toasts: "wrapper", dialogOpen: false };
const NONE = { form: "none" } as const;
const RUN: NonNullable<ViewOptions["autoplay"]> = {
  counts: [10],
  requireLossLimit: false,
  run: { left: 3 },
  draft: () => ({ loss: "", win: "" }),
  keepDraft: () => {},
};

const check = (fields: Partial<RoundCheck> = {}): RoundCheck => ({
  verdict: "ready",
  outOfSync: false,
  cashOutOffered: false,
  ...fields,
});

const started: [string, string | undefined][] = [];
const intents: ViewOptions["intents"] = {
  start: (bet, grantId) => {
    started.push([bet.value, grantId]);
  },
  cashOut: () => {},
  stopAutoplay: () => {},
};
const freeBet = (on: boolean): FreeBetView => {
  const grant = {
    grantId: "g-1",
    stake: idle.bet.defaultBet,
    usesRemaining: 2,
  };
  return {
    grants: [grant],
    chosen: grant,
    on,
    toggle: () => {},
    choose: () => {},
  };
};
// A session that opened: no blocking state.
const { blocking: _loading, ...opened } = initialState;
const state = (fields: Partial<WrapperState> = {}): WrapperState => ({
  ...opened,
  snapshot: idle,
  ...fields,
});

describe("the menu's items for a granted game (W-108, W-112)", () => {
  it("adds none for a game the bar serves", () => {
    expect(hudMenuOf(state(), { intents }, m)).toBeUndefined();
  });

  it("shows the balance, then the free-bet picker whose Place starts the grant's round", () => {
    const menu = hudMenuOf(
      state(),
      {
        intents,
        hud: HUD,
        freeBet: freeBet(true),
      },
      m,
    );
    expect(menu?.balance).toBe(idle.bet.balance.formatted);
    expect(menu?.cashOut).toBeUndefined();
    menu?.freeBet?.place();
    expect(started).toEqual([[idle.bet.defaultBet.value, "g-1"]]);
    expect(menu?.freeBet?.busy).toBe(false);
  });

  it("offers Cash out while the round's cash-out is open, and Stop autoplay during a run", () => {
    const menu = hudMenuOf(
      state({ snapshot: active, check: check({ cashOutOffered: true }) }),
      { intents, hud: HUD, autoplay: RUN },
      m,
    );
    expect(menu?.cashOut).toBe(intents.cashOut);
    expect(menu?.stopAutoplay).toBe(intents.stopAutoplay);
    expect(menu?.freeBet).toBeUndefined();
  });

  it("keeps Cash out under the SDK gate's cover while a round is open (W-110)", () => {
    const menu = hudMenuOf(
      state({
        snapshot: active,
        gameBlocked: true,
        check: check({ cashOutOffered: true }),
      }),
      { intents },
      m,
    );
    expect(menu).toEqual({ cashOut: intents.cashOut });
  });
});

describe("the toasts by mode (W-108)", () => {
  const starting = state({ snapshot: snapshotVector("coinflip-starting") });

  it("shows every status over the bar", () => {
    expect(toastShown(starting, { intents })).toBe(true);
  });

  it("shows a status in progress as a toast with toasts: wrapper, none with game", () => {
    expect(toastShown(starting, { intents, hud: HUD })).toBe(true);
    expect(
      toastShown(starting, { intents, hud: { ...HUD, toasts: "game" } }),
    ).toBe(false);
    expect(toastShown(state(), { intents, hud: HUD })).toBe(false);
  });

  it("always shows a move not confirmed and a connection problem itself", () => {
    const game = { intents, hud: { ...HUD, toasts: "game" as const } };
    expect(
      toastShown(state({ check: check({ unconfirmed: "move" }) }), game),
    ).toBe(true);
    expect(toastShown(state({ connectionProblem: true }), game)).toBe(true);
  });
});

describe("when a granted game's frame takes input (W-109)", () => {
  it("is live at rest", () => {
    expect(hudLive(state(), false, HUD, NONE)).toBe(true);
  });

  it.each([
    ["a Wrapper dialog is open", state(), false, { dialogOpen: true }],
    ["a call is in flight", state(), true, HUD],
    ["the gate blocked the game", state({ gameBlocked: true }), false, HUD],
    [
      "a move is not confirmed",
      state({ check: check({ unconfirmed: "move" }) }),
      false,
      HUD,
    ],
    [
      "the round is out of sync",
      state({ check: check({ outOfSync: true }) }),
      false,
      HUD,
    ],
  ])("is inert while %s", (_name, at, calling, hud) => {
    expect(hudLive(at, calling, hud, NONE)).toBe(false);
  });

  it("is inert under a scrim or a cover", () => {
    expect(hudLive(state(), false, HUD, { form: "scrim", text: "" })).toBe(
      false,
    );
  });
});

/** The cover's lines of a blocked game with a round open. */
const lines = (offered: boolean): readonly string[] => {
  const { overlay } = stagePlan(
    m,
    state({
      snapshot: active,
      gameBlocked: true,
      check: check({ cashOutOffered: offered }),
    }),
    false,
  );
  if (overlay.form !== "cover") throw new Error("no cover");
  return overlay.cover.lines;
};

/** A won round, its result held while the game reveals it (W-101). */
const won = snapshotVector("coinflip-won");
const wonId = won.roundId ?? "";

describe("the SDK gate's cover with a round open (W-110, decision 94)", () => {
  it("points to the menu's Cash out while one is offered", () => {
    expect(lines(true)).toContain(m["state.gameUpdateCashOut"]);
  });

  it("says the round ends by its rules where no cash-out is offered (step 0)", () => {
    expect(lines(false)).toContain(m["state.gameUpdateOpen"]);
    expect(lines(false)).not.toContain(m["state.gameUpdateCashOut"]);
  });
});

describe("the balance chip (D4)", () => {
  it("shows the balance beside the stake while granted", async () => {
    const { mount } = await import("./fixtures/app.ts");
    const ui = mount();
    ui.app.accept({ kind: "snapshot", snapshot: idle }, "poll");
    ui.app.hud({ ...HUD, armed: "€1.00" });
    expect(ui.host.querySelector(".se-balance-chip")?.textContent).toBe(
      `${m["hud.balance"]} ${idle.bet.balance.formatted}`,
    );
  });

  it("reads Updating while a result is held, as the bar's balance does (W-101)", () => {
    const menu = hudMenuOf(
      state({ snapshot: won, revealing: [wonId] }),
      { intents, hud: HUD },
      m,
    );
    expect(menu?.balance).toBe(m["label.balanceUpdating"]);
  });
});
