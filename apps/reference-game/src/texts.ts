// What the game's page says: the heading and the line of detail of each view,
// and the explanation of each refusal. English only: this is a sample, and the
// Snapshot's `context.language` is not used. Text only; no markup. With its
// own HUD (`hud`), the player bets and cashes out in the game, not the Wrapper.

import type { ControllerErrorReason } from "@intraverse/se-client-game-sdk-ts";

import type { BookRound } from "./book-round.ts";
import type { CoinFlipRound, Side } from "./coin-flip.ts";
import type { GameView, TilePick } from "./game.ts";
import type { StepsRound } from "./steps-round.ts";

const SIDE_NAME: Readonly<Record<Side, string>> = Object.freeze({
  heads: "heads",
  tails: "tails",
});

// Why a pick or a HUD command did not succeed: the Wrapper's reasons (W-38's
// four for a pick; W-105's for a granted game) and the SDK's own.
export const REJECTED: Readonly<Record<ControllerErrorReason, string>> =
  Object.freeze({
    not_legal: "That call is not allowed now. Try again.",
    not_active: "The round is not taking a call right now.",
    busy: "Your last call is still on its way. Wait a moment, then try again.",
    invalid: "The game sent a call the Wrapper could not read.",
    stale: "That stake is no longer the one set. Choose it again.",
    no_activation: "Press the button again to place it yourself.",
    too_soon: "Wait a moment before the next bet.",
    not_on_ladder: "That stake is not offered now. Choose another.",
    insufficient: "Your balance does not cover that stake. Choose a lower one.",
    not_granted: "The game's own controls are off. Use the Wrapper's bar.",
    not_now: "The Wrapper cannot take that right now.",
    cancelled: "You cancelled it in the Wrapper.",
    failed: "The Wrapper could not do that. It shows why.",
    timeout: "No answer came in time. The next update shows what happened.",
    closed: "The game stopped talking to the Wrapper.",
    superseded: "Your call did not land: the round moved on.",
  });

/** Where the player bets: the game's own Bet button, or the Wrapper's bar. */
const placeBet = (hud: boolean): string =>
  hud ? "Place a bet" : "Place a bet in the Wrapper";

/** A display multiplier (`×1.94`): a ratio, never an amount of money. */
const times = (multiplier: number): string => `×${multiplier.toFixed(2)}`;

export type Text = {
  readonly heading: string;
  readonly detail: string;
  readonly tone?: "gain" | "loss" | "even";
};

const resultText = (multiplier: number | undefined, detail: string): Text =>
  multiplier === undefined
    ? { heading: "Round over", detail }
    : {
        heading: times(multiplier),
        detail,
        tone: multiplier > 1 ? "gain" : multiplier < 1 ? "loss" : "even",
      };

const called = (side: Side | undefined): string =>
  side === undefined ? "" : ` You called ${SIDE_NAME[side]}.`;

const landed = (side: Side | undefined): string =>
  side === undefined ? "" : `The coin landed ${SIDE_NAME[side]}.`;

const activeText = (round: CoinFlipRound, pending: Side | undefined): Text => {
  if (pending !== undefined) {
    return {
      heading: `Calling ${SIDE_NAME[pending]}`,
      detail: "Waiting for the Wrapper to take your call.",
    };
  }
  if (round.open) {
    return {
      heading: "Call it: heads or tails",
      detail: `A win pays ${times(round.multiplier)}.`,
    };
  }
  return {
    heading: "Waiting for the flip",
    detail: `Your call is in.${called(round.call)}`,
  };
};

const roundText = (
  round: CoinFlipRound,
  pending: Side | undefined,
  hud: boolean,
): Text => {
  switch (round.status) {
    case "idle": {
      return {
        heading: "Ready to flip",
        detail: `${placeBet(hud)} to start a round. A win pays ${times(round.multiplier)}.`,
      };
    }
    case "starting": {
      return {
        heading: "Starting the round",
        detail: "The Wrapper is opening the round. Your call comes next.",
      };
    }
    case "active": {
      return activeText(round, pending);
    }
    case "resolving": {
      return {
        heading: "Flipping the coin",
        detail: `The result is on its way.${called(round.call)}`,
      };
    }
    case "won":
    case "lost": {
      return resultText(
        round.currentMultiplier,
        `${landed(round.landed)}${called(round.call)}`.trim(),
      );
    }
    case "canceled": {
      const why = round.expired
        ? "The round expired before it finished."
        : "The round was canceled.";
      const reveal =
        round.landed === undefined ? "" : ` ${landed(round.landed)}`;
      return { heading: "Round canceled", detail: `${why}${reveal}` };
    }
    default: {
      // A status outside the seven never parses (protocol.ts).
      return { heading: "Waiting for the round", detail: "" };
    }
  }
};

/** A step's row number as the player reads it (rows count from 1). */
const rowNumber = (round: StepsRound, step: number): number =>
  round.steps.findIndex(candidate => candidate.index === step) + 1;

const stepsActiveText = (
  round: StepsRound,
  pending: TilePick | undefined,
  hud: boolean,
): Text => {
  if (pending !== undefined) {
    return {
      heading: `Picking tile ${String(pending.option + 1)} of row ${String(rowNumber(round, pending.step))}`,
      detail: "Waiting for the Wrapper to take your pick.",
    };
  }
  const row =
    round.step === undefined
      ? undefined
      : round.steps.find(candidate => candidate.index === round.step);
  if (round.open && row !== undefined && round.step !== undefined) {
    return {
      heading: `Pick a tile in row ${String(rowNumber(round, round.step))}`,
      detail: `Row ${String(rowNumber(round, round.step))} of ${String(round.steps.length)} pays ×${row.multiplier.toFixed(2)}. Cash out${hud ? "" : " in the Wrapper"} to keep what you have.`,
    };
  }
  return { heading: "Waiting for the next row", detail: "" };
};

const stepsResultText = (round: StepsRound): Text => {
  const paid = round.currentMultiplier;
  const reason = round.expired
    ? "The time limit ended the round."
    : round.status === "lost" && (paid ?? 0) === 0
      ? "A tile ended the round."
      : "The round ended.";
  return resultText(paid, reason);
};

const stepsText = (
  round: StepsRound,
  pending: TilePick | undefined,
  hud: boolean,
): Text => {
  switch (round.status) {
    case "idle": {
      return {
        heading: "Ready to play",
        detail: `${placeBet(hud)} to start a round of ${String(round.steps.length)} rows.`,
      };
    }
    case "starting": {
      return {
        heading: "Starting the round",
        detail: "The Wrapper is opening the round. Your first pick comes next.",
      };
    }
    case "active": {
      return stepsActiveText(round, pending, hud);
    }
    case "resolving": {
      return {
        heading: "Settling the round",
        detail: "The result is on its way.",
      };
    }
    case "won":
    case "lost": {
      return stepsResultText(round);
    }
    case "canceled": {
      return {
        heading: "Round canceled",
        detail: round.expired
          ? "The round expired before it finished."
          : "The round was canceled.",
      };
    }
    default: {
      // A status outside the seven never parses (protocol.ts).
      return { heading: "Waiting for the round", detail: "" };
    }
  }
};

const bookText = (round: BookRound, hud: boolean): Text => {
  switch (round.status) {
    case "idle": {
      return {
        heading: "Ready to play",
        detail: `${placeBet(hud)} to start a round.`,
      };
    }
    case "starting": {
      return {
        heading: "Starting the round",
        detail: "The round is being prepared.",
      };
    }
    case "won":
    case "lost": {
      const { draw } = round;
      return resultText(
        draw?.payoutMultiplier,
        draw === undefined ? "" : `Book ${String(draw.index)} was drawn.`,
      );
    }
    default: {
      // A book round shows only these four statuses (book-snapshot.ts).
      return { heading: "Waiting for the round", detail: "" };
    }
  }
};

/** The heading and detail of `view`, with the game's own HUD or without. */
export const textOf = (view: GameView, hud = false): Text => {
  switch (view.kind) {
    case "unavailable": {
      return view.reason === "not-framed"
        ? {
            heading: "This game runs inside the SuperEngine Wrapper",
            detail:
              "Open it from a game lobby: on its own, it has no round to show.",
          }
        : {
            heading: "This game cannot start",
            detail:
              "The page that opened it did not say where it runs, so the game talks to nobody.",
          };
    }
    case "waiting": {
      return {
        heading: "Waiting for the round",
        detail: "The Wrapper sends the round when it is ready.",
      };
    }
    case "unsupported": {
      return {
        heading: "Nothing to play",
        detail: "This round has no rows. The sample plays rounds with rows.",
      };
    }
    case "round": {
      return roundText(view.round, view.pending, hud);
    }
    case "steps": {
      return stepsText(view.round, view.pending, hud);
    }
    case "book": {
      return bookText(view.round, hud);
    }
    default: {
      return { heading: "", detail: "" };
    }
  }
};
