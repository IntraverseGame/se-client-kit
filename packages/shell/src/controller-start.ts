// A granted game's `start` (W-105, W-106), its checks in the spec's order, the
// first failure answering: `not_now`, `stale`, `not_on_ladder`, `cancelled`
// while a Cancel holds, `too_soon` (one start in flight, and the gap
// `max(minIntervalMs, 500 ms)`), then the activation read and its consumption.
// After them, one dialog: the confirm of a stake above the baseline, else the
// Wrapper's "Keep playing" check once the game sent `KEEP_PLAYING_STARTS`
// starts since the player's last press in the Wrapper; either's Yes counts
// again from 0; a dialog's own presses never reset the count. Then
// `insufficient`, and the shell's start. A Cancel in the confirm answers every
// later start above the baseline `cancelled`, with no dialog, until the game
// arms a stake at or below it or `CANCEL_HOLD_MS` pass on the injected clock.

import type { HudOptions } from "./controller-hud-types.ts";
import type {
  Amount,
  MoneyMessage,
  RejectReason,
} from "./controller-protocol.ts";
import { freeze } from "./freeze.ts";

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
  /** Whether the grant is still in effect, after a dialog. */
  readonly effective: () => boolean;
  /** Answers the pending command, once. */
  readonly settle: (id: string, reason?: RejectReason) => void;
  /** The Wrapper's call: `ok` once it returned, `failed` otherwise. */
  readonly call: (id: string, use: () => Promise<boolean>) => Promise<void>;
};

export type Starts = {
  readonly start: (id: string, amount: string) => Promise<void>;
  /** The game armed `amount`: one at or below the baseline ends a hold. */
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
  // Until then a Cancel holds every start above the baseline (W-106).
  let holdUntil = 0;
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
    if (now() < holdUntil && above(amount, state.baseline)) return "cancelled";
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
    // One dialog per start, before the balance (W-106): the confirm of a
    // raised stake, which stands for a "Keep playing" check due too.
    const raised = above(stake.value, hud.state().baseline);
    if (keepPlayingDue() || raised) {
      const yes = await attempt(() =>
        raised ? hud.confirm(stake) : hud.keepPlaying(stake),
      );
      // The dialog's own presses are not a return to the Wrapper: a Stop
      // keeps the count, so the next start asks again.
      presses = hud.activation.presses();
      // The grant ended while the dialog was open: nothing starts.
      if (!options.effective()) return;
      if (!yes) {
        if (raised) holdUntil = now() + CANCEL_HOLD_MS;
        options.settle(id, "cancelled");
        return;
      }
      starts = 0;
    }
    if (above(stake.value, hud.state().balance)) {
      options.settle(id, "insufficient");
      return;
    }
    lastStart = now();
    starts += 1;
    await options.call(id, () => hud.start(stake.value));
  };

  return freeze({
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
      if (!above(amount, hud.state().baseline)) holdUntil = 0;
    },
  });
};
