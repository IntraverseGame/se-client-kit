// The game's own HUD, drawn only while the Wrapper grants it (W-104 to W-112):
// a stake selector over the ladder `money` sends, a Bet button, a Cash out
// button while a board round is active, and an Autoplay button while the
// session allows autoplay. Amounts are shown as the Wrapper's own text
// (`formatted`) and sent back as their `value`, never a JavaScript number; the
// game is never sent a balance and shows none (decision 103). Each press goes
// to the Wrapper, which checks it (W-105); a refusal shows in the page's alert.

import type { Amount } from "@intraverse/se-client-game-sdk-ts";

import type { ElementBuilder } from "./dom.ts";
import type { Hud, HudCommands } from "./hud-controller.ts";

export type HudPage = {
  readonly element: HTMLElement;
  /**
   * Shows `hud`, or hides the HUD when there is none; `cashOut` while the round
   * on show can be cashed out.
   */
  readonly show: (hud: Hud | undefined, cashOut: boolean) => void;
  readonly on: (controls: HudCommands) => void;
};

const STAKE_ID = "rg-stake";

/** Whether a button takes presses: held ones look held (`aria-disabled`). */
const hold = (button: HTMLButtonElement, held: boolean): void => {
  button.setAttribute("aria-disabled", String(held));
};

export const createHud = (el: ElementBuilder): HudPage => {
  let controls: HudCommands | undefined;
  const stake = el("select", { id: STAKE_ID, class: "rg-stake" });
  const bet = el("button", { type: "button", class: "rg-button" }, ["Bet"]);
  const cashOut = el("button", { type: "button", class: "rg-button" }, [
    "Cash out",
  ]);
  const autoplay = el("button", { type: "button", class: "rg-button" }, [
    "Autoplay",
  ]);
  const element = el(
    "section",
    { class: "rg-hud", role: "group", "aria-label": "Your bet" },
    [
      el("p", { class: "rg-stake-field" }, [
        el("label", { for: STAKE_ID }, ["Stake"]),
        stake,
      ]),
      bet,
      cashOut,
      autoplay,
    ],
  );
  element.hidden = true;

  const pressed =
    (button: HTMLButtonElement, run: (next: HudCommands) => void) =>
    (): void => {
      if (
        controls !== undefined &&
        button.getAttribute("aria-disabled") !== "true"
      ) {
        run(controls);
      }
    };
  bet.addEventListener(
    "click",
    pressed(bet, next => next.bet()),
  );
  cashOut.addEventListener(
    "click",
    pressed(cashOut, next => next.cashOut()),
  );
  autoplay.addEventListener(
    "click",
    pressed(autoplay, next => next.autoplay()),
  );
  stake.addEventListener("change", () => {
    controls?.stake(stake.value);
  });

  // The ladder is rebuilt only when it changes, so a focused selector keeps
  // its place.
  let ladder: readonly Amount[] = [];
  const showStakes = (
    stakes: readonly Amount[],
    armed: Amount | null,
  ): void => {
    const same =
      stakes.length === ladder.length &&
      stakes.every(
        (each, at) =>
          each.value === ladder[at]?.value &&
          each.formatted === ladder[at]?.formatted,
      );
    if (!same) {
      ladder = stakes;
      stake.replaceChildren(
        ...stakes.map(each =>
          el("option", { value: each.value }, [each.formatted]),
        ),
      );
    }
    stake.value = armed?.value ?? "";
  };

  return Object.freeze({
    element,
    show: (hud: Hud | undefined, open: boolean): void => {
      element.hidden = hud === undefined;
      if (hud === undefined) return;
      showStakes(hud.money?.stakes ?? [], hud.money?.armed ?? null);
      hold(bet, hud.busy || (hud.money?.armed ?? null) === null);
      cashOut.hidden = !open;
      hold(cashOut, hud.busy);
      autoplay.hidden = (hud.autoplay?.counts ?? []).length === 0;
      hold(autoplay, hud.busy);
    },
    on: (next: HudCommands): void => {
      controls = next;
    },
  });
};
