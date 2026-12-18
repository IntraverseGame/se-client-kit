// The checks of a granted game's commands (W-105, W-106, W-111), each in the
// order the spec gives, the first failure answering. Every command is pending
// from its arrival to its one `ok` or `reject`: at most 8 at once, an `id`
// already pending is a schema failure, and either is ignored with no answer.
// The checks read the Wrapper's state through `HudOptions.state` at the moment
// of each, and the shell's own use cases re-check what they accept. `start`'s
// are controller-start.ts's.

import type {
  ActivationPort,
  HudAutoplayRequest,
  HudOptions,
} from "./controller-hud-types.ts";
import type {
  AutoplayMessage,
  AutoplayPolicyMessage,
  MoneyMessage,
  RejectReason,
} from "./controller-protocol.ts";
import { attempt, createStarts } from "./controller-start.ts";
import { freeze } from "./freeze.ts";
import type { ParsedCommand } from "./game-message-hud.ts";

/** The most commands pending at once (RFC-013 decision 43). */
export const MAX_PENDING = 8;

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
  /** W-106's self-check failed: the grant is withdrawn once (W-104). */
  readonly withdraw: () => void;
  /** Whether the grant is still in effect. */
  readonly effective: () => boolean;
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
  /**
   * The activation read of a granted `action`, then its consumption with the
   * self-check, as `start`'s (W-106): one pick per press.
   */
  readonly take: () => boolean;
  /** Answers a pending command, once; later answers are dropped. */
  readonly settle: (id: string, reason?: RejectReason) => void;
};

/** W-106's read: `isActive`, and not the Wrapper's own press. */
const activated = (activation: ActivationPort): boolean =>
  !activation.marked() && activation.isActive();

export const createCommands = (options: CommandsOptions): Commands => {
  const { hud, now } = options;
  const pending = new Set<string>();
  let lastAutoplay: number | undefined;

  const settle = (id: string, reason?: RejectReason): void => {
    if (!pending.delete(id)) return;
    options.answer(id, reason);
    if (reason !== undefined) hud.onRefused?.(reason);
  };

  // W-106: read, then consume; a failed self-check withdraws the grant.
  const take = (): boolean => {
    const { activation } = hud;
    if (!activated(activation)) return false;
    if (activation.consume()) return true;
    options.withdraw();
    return false;
  };

  // The Wrapper's call: `ok` once it returned, `failed` otherwise (W-105).
  const call = async (
    id: string,
    use: () => Promise<boolean>,
  ): Promise<void> => {
    settle(id, (await attempt(use)) ? undefined : "failed");
  };

  const starts = createStarts({
    hud,
    now,
    money: options.money,
    take,
    effective: options.effective,
    settle,
    call,
  });

  const stake = (id: string, amount: string): void => {
    const state = hud.state();
    if (!state.live || state.freeBetArmed || state.autoplayRunning) {
      settle(id, "not_now");
      return;
    }
    const ladder = options.money()?.stakes ?? [];
    if (!ladder.some(each => each.value === amount)) {
      settle(id, "not_on_ladder");
      return;
    }
    // Arm first: the Wrapper sends the `money` carrying the new stake before
    // it returns, so that `money` reaches the game before the `ok`. A `money`
    // that failed its own check left the last one standing: `failed`, since
    // every `start` at this amount would be `stale`.
    try {
      hud.arm(amount);
    } catch {
      settle(id, "failed");
      return;
    }
    const carried = options.money()?.armed?.value === amount;
    if (carried) starts.armed(amount);
    settle(id, carried ? undefined : "failed");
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
    const started = await attempt(
      async () => (await hud.autoplay(suggested)) === "started",
    );
    settle(id, started ? undefined : "cancelled");
  };

  const admit = (id: string): boolean => {
    if (pending.has(id) || pending.size >= MAX_PENDING) return false;
    pending.add(id);
    return true;
  };

  return freeze({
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
          void starts.start(command.id, command.amount);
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
    take,
    settle,
  });
};
