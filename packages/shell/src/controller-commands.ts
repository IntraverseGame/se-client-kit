// The checks of a granted game's commands (W-105, W-106, W-111), each in the
// order the spec gives, the first failure answering. Every command is pending
// from its arrival to its one `ok` or `reject`: at most 8 at once, an `id`
// already pending is a schema failure, and either is ignored with no answer.
// The checks read the Wrapper's state through `HudOptions.state` at the moment
// of each, and the shell's own use cases re-check what they accept.

import type {
  ActivationPort,
  HudAutoplayRequest,
  HudOptions,
} from "./controller-hud-types.ts";
import type {
  Amount,
  AutoplayMessage,
  AutoplayPolicyMessage,
  MoneyMessage,
  RejectReason,
} from "./controller-protocol.ts";
import type { ParsedCommand } from "./game-message-hud.ts";

/** The most commands pending at once (RFC-013 decision 43). */
export const MAX_PENDING = 8;

/** The least gap between a game's starts (W-105, decisions 20, 100). */
export const START_GAP_FLOOR_MS = 500;

/** The least time between two autoplay requests (W-111, decision 58). */
export const AUTOPLAY_REQUEST_GAP_MS = 10_000;

export type CommandsOptions = {
  readonly hud: HudOptions;
  readonly now: () => number;
  /** Posts `ok` (no reason) or `reject` for a command. */
  readonly answer: (id: string, reason?: RejectReason) => void;
  /** The last `money` and `autoplayPolicy` sent to the game (W-107). */
  readonly money: () => MoneyMessage | undefined;
  readonly policy: () => AutoplayPolicyMessage | undefined;
  /** How many starts may be in flight: 1, or `rounds.depth` with `overlap`. */
  readonly depth: () => number;
  /** W-106's self-check failed: the grant is withdrawn once (W-104). */
  readonly withdraw: () => void;
};

export type Commands = {
  /**
   * Takes a command in as pending and runs its checks and its use case; one
   * that fails the schema, repeats a pending `id`, or comes ninth is ignored.
   */
  readonly run: (parsed: ParsedCommand) => void;
  /**
   * Takes a granted `action` in as pending (W-105): `false` when its `id` is
   * already pending or 8 are, and it is ignored.
   */
  readonly admit: (id: string) => boolean;
  /** The activation read of `cashout`, a granted `action`, and `autoplay`. */
  readonly read: () => boolean;
  /** Answers a pending command, once; later answers are dropped. */
  readonly settle: (id: string, reason?: RejectReason) => void;
};

/** `a` above `b` as base units; a value that is not one fails closed. */
const above = (a: string, b: string): boolean => {
  try {
    return BigInt(a) > BigInt(b);
  } catch {
    return true;
  }
};

/** W-106's read: `isActive`, and not the Wrapper's own press. */
const activated = (activation: ActivationPort): boolean =>
  !activation.marked() && activation.isActive();

export const createCommands = (options: CommandsOptions): Commands => {
  const { hud, now } = options;
  const pending = new Set<string>();
  let inFlight = 0;
  let lastStart: number | undefined;
  let lastAutoplay: number | undefined;

  const settle = (id: string, reason?: RejectReason): void => {
    if (!pending.delete(id)) return;
    options.answer(id, reason);
  };

  // The Wrapper's call: `ok` once it returned, `failed` otherwise (W-105).
  const call = async (
    id: string,
    use: () => Promise<boolean>,
  ): Promise<void> => {
    let done = false;
    try {
      done = await use();
    } catch {
      done = false;
    }
    settle(id, done ? undefined : "failed");
  };

  const stake = (id: string, amount: string): void => {
    const state = hud.state();
    if (!state.live || state.autoplayRunning) {
      settle(id, "not_now");
      return;
    }
    const ladder = options.money()?.stakes ?? [];
    if (!ladder.some(each => each.value === amount)) {
      settle(id, "not_on_ladder");
      return;
    }
    settle(id);
    hud.arm(amount);
  };

  // W-105's `start`, steps 1 to 7, then the shell's start.
  const startChecks = (amount: string): RejectReason | Amount | undefined => {
    const state = hud.state();
    if (!state.live || state.freeBetArmed || state.autoplayRunning) {
      return "not_now";
    }
    const money = options.money();
    if (money?.armed?.value !== amount) return "stale";
    const onLadder = money.stakes.find(each => each.value === amount);
    if (onLadder === undefined) return "not_on_ladder";
    const gap = Math.max(state.minIntervalMs, START_GAP_FLOOR_MS);
    if (
      inFlight >= options.depth() ||
      (lastStart !== undefined && now() - lastStart < gap)
    ) {
      return "too_soon";
    }
    const { activation } = hud;
    if (!activated(activation)) return "no_activation";
    if (!activation.consume()) {
      options.withdraw();
      return "no_activation";
    }
    if (above(amount, state.balance)) return "insufficient";
    return above(amount, state.baseline) ? onLadder : undefined;
  };

  const confirmed = async (raised: Amount): Promise<boolean> => {
    try {
      return await hud.confirm(raised);
    } catch {
      return false;
    }
  };

  const start = async (id: string, amount: string): Promise<void> => {
    const checked = startChecks(amount);
    if (typeof checked === "string") {
      settle(id, checked);
      return;
    }
    // A start waiting on the confirm counts as in flight (W-105, step 4).
    inFlight += 1;
    try {
      // A stake above the baseline needs the player's confirm (W-106).
      if (checked !== undefined && !(await confirmed(checked))) {
        settle(id, "cancelled");
        return;
      }
      lastStart = now();
      await call(id, () => hud.start(amount));
    } finally {
      inFlight -= 1;
    }
  };

  const cashOut = (id: string): void => {
    const state = hud.state();
    if (!state.live || !state.cashOutOpen) {
      settle(id, "not_now");
      return;
    }
    if (!activated(hud.activation)) {
      settle(id, "no_activation");
      return;
    }
    void call(id, hud.cashOut);
  };

  // W-111's order: the off state, the fields, the dialog or run, the 10 s,
  // then the activation read.
  const autoplay = async (
    id: string,
    request?: AutoplayMessage,
  ): Promise<void> => {
    const state = hud.state();
    const counts = options.policy()?.counts ?? null;
    if (counts === null || state.freeBetArmed) {
      settle(id, "not_now");
      return;
    }
    if (request === undefined || !counts.includes(request.rounds)) {
      // A schema failure: ignored, with no answer.
      pending.delete(id);
      return;
    }
    if (state.autoplayDialogOpen || state.autoplayRunning) {
      settle(id, "not_now");
      return;
    }
    if (
      lastAutoplay !== undefined &&
      now() - lastAutoplay < AUTOPLAY_REQUEST_GAP_MS
    ) {
      settle(id, "too_soon");
      return;
    }
    if (!activated(hud.activation)) {
      settle(id, "no_activation");
      return;
    }
    lastAutoplay = now();
    const { schema: _schema, type: _type, id: _id, ...fields } = request;
    const suggested: HudAutoplayRequest = fields;
    let outcome: "started" | "cancelled" = "cancelled";
    try {
      outcome = await hud.autoplay(suggested);
    } catch {
      outcome = "cancelled";
    }
    settle(id, outcome === "started" ? undefined : "cancelled");
  };

  const admit = (id: string): boolean => {
    if (pending.has(id) || pending.size >= MAX_PENDING) return false;
    pending.add(id);
    return true;
  };

  return Object.freeze({
    run: ({ type, id, command }: ParsedCommand): void => {
      // `autoplay`'s off state is answered before its fields are (W-111).
      if (command === undefined && type !== "autoplay") return;
      if (!admit(id)) return;
      if (command === undefined) {
        void autoplay(id);
        return;
      }
      switch (command.type) {
        case "stake": {
          stake(command.id, command.amount);
          break;
        }
        case "start": {
          void start(command.id, command.amount);
          break;
        }
        case "cashout": {
          cashOut(command.id);
          break;
        }
        case "autoplay": {
          void autoplay(command.id, command);
          break;
        }
        default: {
          break;
        }
      }
    },
    admit,
    read: (): boolean => activated(hud.activation),
    settle,
  });
};
