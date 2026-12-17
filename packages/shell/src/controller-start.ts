// A granted game's `start` (W-105, W-106), its checks in the spec's order, the
// first failure answering: `not_now`, `stale`, `not_on_ladder`, `cancelled`
// while a Cancel holds, `too_soon` (one start in flight, and the gap
// `max(minIntervalMs, 500 ms)`), then the activation read and its consumption.
// After them, the Wrapper's "Keep playing" check once the game sent
// `KEEP_PLAYING_STARTS` starts since the player's last press in the Wrapper,
// the confirm of a stake above the baseline, `insufficient`, and the shell's
// start. A Cancel in the confirm answers later starts at that stake
// `cancelled`, with no dialog, until the game arms another stake or
// `CANCEL_HOLD_MS` pass on the injected clock.

import type { HudOptions } from "./controller-hud-types.ts";
import type {
  Amount,
  MoneyMessage,
  RejectReason,
} from "./controller-protocol.ts";

/** The least gap between a game's starts (W-105, decisions 20, 100). */
export const START_GAP_FLOOR_MS = 500;

/** The game's starts since the player's last Wrapper press that ask again. */
export const KEEP_PLAYING_STARTS = 25;

/** How long a Cancel in the confirm answers its stake's starts (W-106). */
export const CANCEL_HOLD_MS = 30_000;

export type StartOptions = {
  readonly hud: HudOptions;
  readonly now: () => number;
  /** The last `money` sent to the game (W-107). */
  readonly money: () => MoneyMessage | undefined;
  /** W-106's activation read, then its consumption with the self-check. */
  readonly take: () => boolean;
  /** Answers the pending command, once. */
  readonly settle: (id: string, reason?: RejectReason) => void;
  /** The Wrapper's call: `ok` once it returned, `failed` otherwise. */
  readonly call: (id: string, use: () => Promise<boolean>) => Promise<void>;
};

export type Starts = {
  readonly start: (id: string, amount: string) => Promise<void>;
  /** The game armed `amount`: a Cancel at another stake no longer holds. */
  readonly armed: (amount: string) => void;
};

/** `a` above `b` as base units; a value that is not one fails closed. */
const above = (a: string, b: string): boolean => {
  try {
    return BigInt(a) > BigInt(b);
  } catch {
    return true;
  }
};

/** What the Wrapper's `use` answered; a throw or a rejection is `false`. */
export const attempt = async (
  use: () => Promise<boolean>,
): Promise<boolean> => {
  try {
    return await use();
  } catch {
    return false;
  }
};

export const createStarts = (options: StartOptions): Starts => {
  const { hud, now } = options;
  let inFlight = false;
  let lastStart: number | undefined;
  let hold: { readonly amount: string; readonly until: number } | undefined;
  let starts = 0;
  let presses: number | undefined;

  const checks = (amount: string): RejectReason | Amount => {
    const state = hud.state();
    if (!state.live || state.freeBetArmed || state.autoplayRunning) {
      return "not_now";
    }
    const money = options.money();
    if (money?.armed?.value !== amount) return "stale";
    const onLadder = money.stakes.find(each => each.value === amount);
    if (onLadder === undefined) return "not_on_ladder";
    if (hold?.amount === amount && now() < hold.until) return "cancelled";
    const gap = Math.max(state.minIntervalMs, START_GAP_FLOOR_MS);
    if (inFlight || (lastStart !== undefined && now() - lastStart < gap)) {
      return "too_soon";
    }
    return options.take() ? onLadder : "no_activation";
  };

  // The starts count from the player's last press in the Wrapper.
  const keepPlayingDue = (): boolean => {
    const seen = hud.activation.presses();
    if (seen !== presses) {
      presses = seen;
      starts = 0;
    }
    return starts >= KEEP_PLAYING_STARTS;
  };

  const proceed = async (id: string, stake: Amount): Promise<void> => {
    if (keepPlayingDue()) {
      if (!(await attempt(() => hud.keepPlaying(stake)))) {
        options.settle(id, "cancelled");
        return;
      }
      starts = 0;
    }
    // The confirm of a raised stake comes before the balance (W-106).
    if (
      above(stake.value, hud.state().baseline) &&
      !(await attempt(() => hud.confirm(stake)))
    ) {
      hold = { amount: stake.value, until: now() + CANCEL_HOLD_MS };
      options.settle(id, "cancelled");
      return;
    }
    if (above(stake.value, hud.state().balance)) {
      options.settle(id, "insufficient");
      return;
    }
    lastStart = now();
    starts += 1;
    await options.call(id, () => hud.start(stake.value));
  };

  return Object.freeze({
    start: async (id: string, amount: string): Promise<void> => {
      const checked = checks(amount);
      if (typeof checked === "string") {
        options.settle(id, checked);
        return;
      }
      // A start waiting on a dialog counts as in flight (W-105).
      inFlight = true;
      try {
        await proceed(id, checked);
      } finally {
        inFlight = false;
      }
    },
    armed: (amount: string): void => {
      if (hold?.amount !== amount) hold = undefined;
    },
  });
};
