// A Cash or Crash `[3,3,4]` steps game over the player-seed round (T-12, T-27):
// the rows the reference game plays, laid over the engine's Snapshots
// (`engine.shapeSnapshots`) or a test's own documents. The rows and quotes are
// the Snapshot's own fields; nothing here is secret.

import type { SeedCase } from "./player-seed-round.ts";
import { amountOf, type Stage } from "./player-seed-snapshot.ts";

type Json = Record<string, unknown>;

const ROWS = [
  { optionCount: 3, multiplier: 1.455 },
  { optionCount: 3, multiplier: 2.182 },
  { optionCount: 4, multiplier: 2.909 },
] as const;

/** A row's pick: the tile chosen, and the one that would have crashed. */
export type Pick = { readonly selected: number; readonly losing: number };

type Shape = {
  /** The rows picked so far, in order. */
  readonly picks: readonly Pick[];
  /** The Snapshot's `cashOutValue`, in thousandths of the stake. */
  readonly quote?: number;
  /** The close reveals every row's crash tile, as a cash-out's does. */
  readonly revealAll?: boolean;
};

/** The payout or quote of `thousandths` of `round`'s stake, as an `Amount`. */
export const stakeShare = (round: SeedCase, thousandths: number): Json =>
  amountOf(
    ((BigInt(round.stake) * BigInt(thousandths)) / 1000n).toString(),
    round.currency,
  );

/** The editor of every Snapshot's rows, for `engine.shapeSnapshots`. */
export const stepsShape =
  (round: SeedCase, shape: Shape) =>
  (document: Json, stage: Stage): void => {
    const played =
      stage === "active" ||
      stage === "resolving" ||
      stage === "won" ||
      stage === "lost";
    const picks = played ? shape.picks : [];
    const closed = stage === "won" || stage === "lost";
    document["config"] = {
      kind: "steps",
      steps: ROWS.map((row, index) => {
        const pick = picks[index];
        const reveal = closed && shape.revealAll === true;
        return {
          index,
          ...row,
          ...(pick === undefined
            ? reveal
              ? { losingIndex: index === 1 ? 0 : 3 }
              : {}
            : { selectedIndex: pick.selected, losingIndex: pick.losing }),
        };
      }),
    };
    if (!played) return;
    document["step"] = picks.length;
    document["currentMultiplier"] = ROWS[picks.length - 1]?.multiplier ?? 1;
    if (stage === "active" && shape.quote !== undefined) {
      document["cashOutValue"] = stakeShare(round, shape.quote);
    }
  };

/** The vector's three picks, one per row, each surviving (the last row wins). */
export const LAST_ROW_PICKS: readonly Pick[] = [
  { selected: 0, losing: 2 },
  { selected: 2, losing: 0 },
  { selected: 1, losing: 3 },
];

/** The first row's pick: tile 3 survives, tile 2 was the crash. */
export const FIRST_PICK: Pick = { selected: 2, losing: 1 };

/** A quote as the Wrapper shows it (W-34), for the specs that take the steps. */
export { shownAmount } from "./shown-amount.ts";
