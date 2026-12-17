// Shared test inputs: a game's connect options and a `steps` Snapshot copy.

import type { ConnectOptions } from "../client-types.ts";
import type { Money } from "../money.ts";
import type { GameSnapshot, GameStep } from "../snapshot-types.ts";
import { ROUND_STATUSES } from "../vocabulary.ts";

export const HUD_GAME: ConnectOptions = {
  capabilities: ["controls", "reveal", "inset", "reveal", "sound"],
  presentations: ["steps"],
  statuses: ROUND_STATUSES,
  toasts: "game",
};

export const PLAIN_GAME: ConnectOptions = {
  capabilities: [],
  presentations: ["steps"],
  statuses: ROUND_STATUSES,
};

export const ROUND = "01890a5d-ac96-774b-bcce-b302099a8057";

/** A `steps` copy of `roundId`, with `selected` picks in step order. */
export const stepsSnapshot = (
  roundId: string,
  selected: readonly number[],
  version: number = selected.length + 1,
): GameSnapshot => ({
  version,
  presentation: "steps",
  status: "active",
  roundId,
  step: selected.length,
  context: { language: "en", device: "desktop", theme: {} },
  config: {
    kind: "steps",
    steps: [0, 1, 2].map((index): GameStep => {
      const selectedIndex = selected[index];
      return selectedIndex === undefined
        ? { index, optionCount: 3, multiplier: 1.5 }
        : { index, optionCount: 3, multiplier: 1.5, selectedIndex };
    }),
  },
});

export const MONEY: Money = Object.freeze({
  stakes: [
    { value: "100", formatted: "€1.00" },
    { value: "200", formatted: "€2.00" },
  ],
  armed: { value: "100", formatted: "€1.00" },
  payout: null,
  banked: null,
});
