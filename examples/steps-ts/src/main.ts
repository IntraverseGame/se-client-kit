// A minimal steps game on the game SDK: a stake picker, a Bet button, and a
// Cash out button while the Wrapper grants the HUD, and the current step's
// options as pick buttons in every mode. It plays `steps` rounds (Coin Flip,
// Cash or Crash): the player picks an option per step, and may cash out
// between steps while the Wrapper says a cash-out is open (`money.banked`).

import {
  connect,
  ControllerError,
  type ControllerErrorReason,
  type Events,
  type Money,
} from "@intraverse/se-client-game-sdk-ts";

const find = <E extends Element>(selector: string): E => {
  const element = document.querySelector<E>(selector);
  if (element === null) throw new Error(`${selector} is missing from the page`);
  return element;
};

const hud = find<HTMLElement>("#hud");
const stakes = find<HTMLElement>("#stakes");
const options = find<HTMLElement>("#options");
const bet = find<HTMLButtonElement>("#bet");
const cashOut = find<HTMLButtonElement>("#cash-out");
const round = find<HTMLElement>("#round");
const line = find<HTMLElement>("#line");

const REFUSAL_TEXT: Partial<Record<ControllerErrorReason, string>> = {
  insufficient: "Your balance is too low for this stake.",
  too_soon: "One moment, please.",
  no_activation: "Press again to play.",
  cancelled: "Bet cancelled.",
  not_now: "Not now.",
  not_legal: "That option is not open.",
  superseded: "The round moved on.",
};

const sdk = await connect({
  capabilities: ["reveal", "controls"],
  presentations: ["steps"],
});

let money: Money | undefined;
let snapshot: Events["snapshot"] | undefined;
let busy = false;
const revealed = new Set<string>();

// Every command rejects with a ControllerError; show the game's own words.
const send = async (command: Promise<void>): Promise<void> => {
  busy = true;
  render();
  try {
    await command;
  } catch (error) {
    if (!(error instanceof ControllerError)) throw error;
    line.textContent = REFUSAL_TEXT[error.reason] ?? "";
  } finally {
    busy = false;
    render();
  }
};

const button = (text: string, onPress: () => void): HTMLButtonElement => {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = text;
  element.addEventListener("click", onPress);
  return element;
};

const render = (): void => {
  const active = snapshot?.status === "active";
  const open =
    snapshot !== undefined &&
    ["starting", "active", "resolving"].includes(snapshot.status);
  const armed = money?.armed ?? null;
  bet.textContent = armed === null ? "Bet" : `Bet ${armed.formatted}`;
  bet.disabled = armed === null || open || busy;
  // A cash-out is open while the Wrapper sends a banked amount.
  const banked = money?.banked ?? null;
  cashOut.textContent =
    banked === null ? "Cash out" : `Cash out ${banked.formatted}`;
  cashOut.disabled = !active || banked === null || busy;
  for (const option of options.querySelectorAll("button")) {
    option.disabled = !active || busy;
  }
};

const renderStakes = (next: Money): void => {
  money = next;
  stakes.replaceChildren(
    ...next.stakes.map(stake => {
      const element = button(stake.formatted, () => {
        void send(sdk.setStake(stake.value));
      });
      element.setAttribute(
        "aria-pressed",
        String(stake.value === next.armed?.value),
      );
      return element;
    }),
  );
  render();
};

const renderRound = (next: Events["snapshot"]): void => {
  snapshot = next;
  if (next.presentation !== "steps") return;
  const current = next.config.steps.find(step => step.index === next.step);
  options.replaceChildren(
    ...Array.from({ length: current?.optionCount ?? 0 }, (_, option) =>
      button(`Option ${String(option + 1)}`, () => {
        // A pick, from the player's own press: the SDK sends it as an action.
        void send(sdk.pick(current?.index ?? 0, option));
      }),
    ),
  );
  const settled = next.status === "won" || next.status === "lost";
  round.textContent = settled
    ? `${next.status === "won" ? "Won" : "Lost"} ×${String(next.currentMultiplier ?? 0)}`
    : next.status === "active"
      ? `Step ${String((next.step ?? 0) + 1)}: pick an option`
      : "Place a bet";
  render();
  const id = next.roundId;
  if (settled && id !== undefined && !revealed.has(id)) {
    revealed.add(id);
    // The reveal is shown at once here; a real game says `revealed` when its
    // animation ends, once per round.
    void sdk.revealed(id);
  }
};

bet.addEventListener("click", () => {
  const armed = money?.armed;
  if (armed === null || armed === undefined) return;
  line.textContent = "";
  void send(sdk.start(armed.value));
});

cashOut.addEventListener("click", () => {
  void send(sdk.cashOut());
});

// Without the grant, the Wrapper's bar bets and cashes out; picks stay ours. A
// grant withdrawn later reloads this frame, which then connects ungranted.
hud.hidden = !sdk.grant.granted;
sdk.on("money", renderStakes);
sdk.on("snapshot", renderRound);
