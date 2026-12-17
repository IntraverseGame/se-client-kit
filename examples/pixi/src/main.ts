// A minimal game HUD on the game SDK, drawn with PixiJS: stake chips and a bet
// button on the canvas, shown only while the Wrapper grants the HUD. It plays
// book rounds (the `playback` presentation) and shows each result as text. A
// live region says what the canvas shows, for screen readers.

import {
  connect,
  ControllerError,
  type ControllerErrorReason,
  type Events,
  type Money,
  type Status,
} from "@intraverse/se-client-game-sdk-ts";
import { Application, Container, Graphics, Text } from "pixi.js";
import "pixi.js/unsafe-eval"; // oxlint-disable-line import/no-unassigned-import -- PixiJS's documented side-effect entry that lets it run under the page's CSP without `unsafe-eval`

const HEIGHT = 48;
const CHIP_WIDTH = 96;
const GAP = 12;
const TEXT_STYLE = {
  fill: "#f2f4f8",
  fontFamily: "system-ui, sans-serif",
  fontSize: 18,
} as const;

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

type Button = {
  readonly view: Container;
  readonly draw: (text: string, selected: boolean, disabled: boolean) => void;
};

const makeButton = (width: number, onTap: () => void): Button => {
  const view = new Container({ eventMode: "static" });
  const shape = new Graphics();
  const label = new Text({ text: "", style: TEXT_STYLE });
  label.anchor.set(0.5);
  label.position.set(width / 2, HEIGHT / 2);
  view.addChild(shape, label);
  view.accessible = true;
  view.accessibleType = "button";
  let enabled = true;
  view.on("pointertap", () => {
    if (enabled) onTap();
  });
  return {
    view,
    draw: (text, selected, disabled) => {
      enabled = !disabled;
      label.text = text;
      view.accessibleTitle = text;
      view.cursor = disabled ? "not-allowed" : "pointer";
      view.alpha = disabled ? 0.6 : 1;
      shape
        .clear()
        .roundRect(0, 0, width, HEIGHT, 8)
        .fill("#1c2230")
        .stroke({ width: 2, color: selected ? "#f2c14e" : "#8a94a6" });
    },
  };
};

const announcer = document.querySelector("#announce");
const announce = (text: string): void => {
  if (announcer !== null) announcer.textContent = text;
};

const app = new Application();
await app.init({ background: "#10141c", resizeTo: window, antialias: true });
document.body.prepend(app.canvas);

// The HUD and the result sit at the top: while granted, the Wrapper keeps its
// own band (menu, chips, receipt) over the frame's bottom edge, `layout` high,
// and nothing of the game may sit under it.
const hud = new Container({ x: 24, y: 24, visible: false });
const chips = new Container();
const round = new Text({
  text: "Waiting for the Wrapper",
  style: { ...TEXT_STYLE, fontSize: 32 },
  x: 24,
  y: 164,
});
app.stage.addChild(hud, round);

const sdk = await connect({
  capabilities: ["reveal", "controls"],
  presentations: ["playback"],
  toasts: "game",
});

let money: Money | undefined;
let roundOpen = false;
let starting = false;
const revealed = new Set<string>();

// Every command rejects with a ControllerError; say the game's own words.
const send = async (command: Promise<void>): Promise<void> => {
  try {
    await command;
  } catch (error) {
    if (!(error instanceof ControllerError)) throw error;
    announce(REFUSAL_TEXT[error.reason] ?? "");
  }
};

const bet = makeButton(CHIP_WIDTH * 2 + GAP, () => {
  const armed = money?.armed;
  if (armed === null || armed === undefined) return;
  starting = true;
  drawBet();
  void send(sdk.start(armed.value)).finally(() => {
    starting = false;
    drawBet();
  });
});
bet.view.y = HEIGHT + GAP;
hud.addChild(chips, bet.view);

const drawBet = (): void => {
  const armed = money?.armed ?? null;
  bet.draw(
    armed === null ? "Bet" : `Bet ${armed.formatted}`,
    false,
    armed === null || roundOpen || starting,
  );
};

const renderStakes = (next: Money): void => {
  money = next;
  for (const old of chips.removeChildren()) old.destroy({ children: true });
  next.stakes.forEach((stake, index) => {
    const chip = makeButton(CHIP_WIDTH, () => {
      void send(sdk.setStake(stake.value));
    });
    // Show the Wrapper's text; never compute an amount as a number.
    chip.draw(stake.formatted, stake.value === next.armed?.value, false);
    chip.view.x = index * (CHIP_WIDTH + GAP);
    chips.addChild(chip.view);
  });
  drawBet();
  if (next.armed !== null) announce(`Stake ${next.armed.formatted}`);
};

const renderRound = (snapshot: Events["snapshot"]): void => {
  roundOpen = ["starting", "active", "resolving"].includes(snapshot.status);
  const draw =
    snapshot.presentation === "playback" ? snapshot.config.draw : undefined;
  round.text =
    draw === undefined
      ? roundOpen
        ? "Playing…"
        : "Place a bet"
      : `${snapshot.status === "won" ? "Won" : "Lost"} ×${String(draw.payoutMultiplier)}`;
  drawBet();
  const id = snapshot.roundId;
  if (draw !== undefined && id !== undefined && !revealed.has(id)) {
    revealed.add(id);
    announce(round.text);
    // A real game says `revealed` when its reveal animation ends.
    void send(sdk.revealed(id));
  }
};

// Without the grant the Wrapper's bar plays the game. A grant withdrawn later
// reloads this frame, which then connects ungranted.
hud.visible = sdk.grant.granted;
sdk.on("money", renderStakes);
sdk.on("status", status => {
  if (status !== "none") announce(STATUS_TEXT[status]);
});
sdk.on("snapshot", renderRound);
