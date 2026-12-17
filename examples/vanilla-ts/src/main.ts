// A minimal game HUD on the game SDK: a stake picker and a bet button in the
// DOM, shown only while the Wrapper grants the HUD. It plays book rounds (the
// `playback` presentation) and shows each result as text.

import {
  connect,
  ControllerError,
  type ControllerErrorReason,
  type Events,
  type Money,
  type Status,
} from "@intraverse/se-client-game-sdk-ts";

const find = <E extends Element>(selector: string): E => {
  const element = document.querySelector<E>(selector);
  if (element === null) throw new Error(`${selector} is missing from the page`);
  return element;
};

const hud = find<HTMLElement>("#hud");
const stakes = find<HTMLElement>("#stakes");
const bet = find<HTMLButtonElement>("#bet");
const round = find<HTMLElement>("#round");
const line = find<HTMLElement>("#line");

// The game's own words. The Wrapper shows blocking states and failures itself.
const STATUS_TEXT: Readonly<Record<Status, string>> = {
  none: "",
  preparing: "Placing your bet…",
  settling: "Settling…",
  autoplay: "Autoplay is running.",
  confirming: "Confirm in the dialog to continue.",
};

const REFUSAL_TEXT: Partial<Record<ControllerErrorReason, string>> = {
  insufficient: "Your balance is too low for this stake.",
  too_soon: "One moment, please.",
  no_activation: "Press Bet to play.",
  cancelled: "Bet cancelled.",
  not_now: "Not now.",
};

const sdk = await connect({
  capabilities: ["reveal", "controls"],
  presentations: ["playback"],
  toasts: "game",
});

let money: Money | undefined;
let roundOpen = false;
let starting = false;
const revealed = new Set<string>();

const updateBet = (): void => {
  const armed = money?.armed ?? null;
  bet.textContent = armed === null ? "Bet" : `Bet ${armed.formatted}`;
  bet.disabled = armed === null || roundOpen || starting;
};

// Every command rejects with a ControllerError; show the game's own words.
const send = async (command: Promise<void>): Promise<void> => {
  try {
    await command;
  } catch (error) {
    if (!(error instanceof ControllerError)) throw error;
    line.textContent = REFUSAL_TEXT[error.reason] ?? "";
  }
};

const renderStakes = (next: Money): void => {
  money = next;
  stakes.replaceChildren(
    ...next.stakes.map(stake => {
      const button = document.createElement("button");
      button.type = "button";
      // Show the Wrapper's text; compare values as strings or bigint, never as
      // a JavaScript number.
      button.textContent = stake.formatted;
      button.setAttribute(
        "aria-pressed",
        String(stake.value === next.armed?.value),
      );
      button.addEventListener("click", () => {
        void send(sdk.setStake(stake.value));
      });
      return button;
    }),
  );
  updateBet();
};

// Without the grant the Wrapper's bar plays the game. A grant withdrawn later
// reloads this frame, which then connects ungranted.
const showHud = (shown: boolean): void => {
  hud.hidden = !shown;
  if (!shown) line.textContent = "";
};

const renderRound = (snapshot: Events["snapshot"]): void => {
  roundOpen = ["starting", "active", "resolving"].includes(snapshot.status);
  const draw =
    snapshot.presentation === "playback" ? snapshot.config.draw : undefined;
  if (draw === undefined) {
    round.textContent = roundOpen ? "Playing…" : "Place a bet";
  } else {
    round.textContent = `${snapshot.status === "won" ? "Won" : "Lost"} ×${String(draw.payoutMultiplier)}`;
  }
  updateBet();
  // The reveal is shown at once here; a real game says `revealed` when its
  // animation ends, once per round.
  const id = snapshot.roundId;
  if (draw !== undefined && id !== undefined && !revealed.has(id)) {
    revealed.add(id);
    void send(sdk.revealed(id));
  }
};

bet.addEventListener("click", () => {
  const armed = money?.armed;
  if (armed === null || armed === undefined) return;
  starting = true;
  updateBet();
  line.textContent = "";
  void send(sdk.start(armed.value)).finally(() => {
    starting = false;
    updateBet();
  });
});

showHud(sdk.grant.granted);
sdk.on("money", renderStakes);
sdk.on("status", status => {
  line.textContent = STATUS_TEXT[status];
});
sdk.on("snapshot", renderRound);
