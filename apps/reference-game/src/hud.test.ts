// The game's custom-HUD mode (W-104 to W-112, RFC-013): granted the HUD in two
// phases, it draws its own stake selector over `money.stakes`, a Bet button, a
// Cash out button on an active board round, and an Autoplay button while the
// session allows autoplay, and shows no balance; each press sends its command,
// and a refusal shows in the alert. Refused, or once the grant is withdrawn,
// it draws none and plays with the Wrapper's bar.

import type { Money } from "@intraverse/se-client-game-sdk-ts";
import { describe, expect, it } from "vitest";

import { CASH_OR_CRASH } from "./fixtures/cash-or-crash.ts";
import { alertText, callButton, detail, mount } from "./fixtures/page.ts";
import { SNAPSHOTS, snapshotMessage } from "./fixtures/snapshots.ts";
import {
  type FakeWrapper,
  send,
  sentTypes,
  settle,
} from "./fixtures/wrapper.ts";

const MONEY: Money = {
  stakes: [
    { value: "100", formatted: "€1.00" },
    { value: "250", formatted: "€2.50" },
  ],
  armed: { value: "100", formatted: "€1.00" },
  payout: null,
  banked: null,
};

const granted = async () => {
  const mounted = await mount(true, { answer: "grant" });
  mounted.wrapper.money(MONEY);
  mounted.wrapper.autoplayPolicy({ counts: [10, 25], requireLossLimit: false });
  return mounted;
};

const hud = (host: HTMLElement): HTMLElement | null =>
  host.querySelector<HTMLElement>(".rg-hud");

const stakeSelect = (host: HTMLElement): HTMLSelectElement => {
  const select = host.querySelector<HTMLSelectElement>("#rg-stake");
  if (select === null) throw new Error("no stake selector");
  return select;
};

/** The id of the last command of `type` the game sent. */
const idOf = (wrapper: FakeWrapper, type: "stake" | "start"): string =>
  wrapper.last(type)?.id ?? "";

describe("the custom-HUD mode", () => {
  it("acknowledges the grant and draws its HUD over the ladder, with no balance", async () => {
    const { wrapper, host } = await granted();
    send(wrapper, snapshotMessage(SNAPSHOTS.idle));
    expect(sentTypes(wrapper)).toEqual(["hello", "controlsAck"]);
    expect(hud(host)?.hidden).toBe(false);
    expect(hud(host)?.getAttribute("aria-label")).toBe("Your bet");
    const select = stakeSelect(host);
    expect(host.querySelector('label[for="rg-stake"]')?.textContent).toBe(
      "Stake",
    );
    expect(
      [...select.options].map(option => [option.value, option.textContent]),
    ).toEqual([
      ["100", "€1.00"],
      ["250", "€2.50"],
    ]);
    expect(select.value).toBe("100");
    expect(hud(host)?.textContent).not.toMatch(/balance/iu);
    expect(detail(host)).toBe(
      "Place a bet to start a round. A win pays ×1.94.",
    );
  });

  it("arms a stake from the selector and holds the HUD until it is answered", async () => {
    const { wrapper, host } = await granted();
    const select = stakeSelect(host);
    select.value = "250";
    select.dispatchEvent(new Event("change"));
    expect(wrapper.last("stake")).toMatchObject({ amount: "250" });
    expect(callButton(host, "Bet").getAttribute("aria-disabled")).toBe("true");
    wrapper.ok(idOf(wrapper, "stake"));
    await settle();
    wrapper.money({ ...MONEY, armed: { value: "250", formatted: "€2.50" } });
    expect(callButton(host, "Bet").getAttribute("aria-disabled")).toBe("false");
    expect(select.value).toBe("250");
  });

  it("bets the armed stake, and shows a refusal in the alert", async () => {
    const { wrapper, host } = await granted();
    callButton(host, "Bet").click();
    expect(wrapper.last("start")).toMatchObject({ amount: "100" });
    // One command at a time: a second press while held sends nothing.
    callButton(host, "Bet").click();
    expect(sentTypes(wrapper).filter(type => type === "start")).toHaveLength(1);
    wrapper.reject(idOf(wrapper, "start"), "insufficient");
    await settle();
    expect(alertText(host)).toBe(
      "Your balance does not cover that stake. Choose a lower one.",
    );
    callButton(host, "Bet").click();
    expect(alertText(host)).toBe("");
  });

  it("offers a cash-out on an active board round only", async () => {
    const { wrapper, host } = await granted();
    send(wrapper, snapshotMessage(CASH_OR_CRASH.idle));
    expect(callButton(host, "Cash out").hidden).toBe(true);
    send(wrapper, snapshotMessage(CASH_OR_CRASH.active));
    expect(callButton(host, "Cash out").hidden).toBe(false);
    expect(detail(host)).toMatch(/Cash out to keep what you have\.$/u);
    callButton(host, "Cash out").click();
    expect(sentTypes(wrapper).at(-1)).toBe("cashout");
  });

  it("asks for autoplay while the session allows it", async () => {
    const { wrapper, host } = await granted();
    callButton(host, "Autoplay").click();
    expect(wrapper.last("autoplay")).toMatchObject({ rounds: 10 });
    wrapper.autoplayPolicy({ counts: null, requireLossLimit: false });
    expect(callButton(host, "Autoplay").hidden).toBe(true);
  });

  it("picks through the SDK while granted", async () => {
    const { wrapper, host } = await granted();
    send(wrapper, snapshotMessage(SNAPSHOTS.active));
    callButton(host, "Tails").click();
    expect(wrapper.last("action")).toMatchObject({
      args: { step: 0, option: 1 },
    });
  });

  it("drops its HUD when the grant is withdrawn, and plays with the bar", async () => {
    const { wrapper, host } = await granted();
    send(wrapper, snapshotMessage(SNAPSHOTS.idle));
    wrapper.withdraw();
    expect(hud(host)?.hidden).toBe(true);
    expect(detail(host)).toBe(
      "Place a bet in the Wrapper to start a round. A win pays ×1.94.",
    );
    callButton(host, "Bet").click();
    expect(sentTypes(wrapper)).not.toContain("start");
  });

  it("draws no HUD when the grant is refused", async () => {
    const { wrapper, host } = await mount(true, { answer: "refuse" });
    wrapper.money(MONEY);
    expect(hud(host)?.hidden).toBe(true);
    expect(sentTypes(wrapper)).toEqual(["hello"]);
  });
});
