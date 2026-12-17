// The client's commands (RFC-013 section F, decisions 27, 43, 91; W-105): each
// gets an `id` and settles on the Wrapper's `ok` or `reject`, or rejects
// `timeout`. At most 8 are pending, as the Wrapper allows; a ninth would get no
// answer, so it rejects `timeout` at once and is not sent. A HUD command while
// the grant is not in effect rejects `not_granted` and is not sent. A pick
// while not granted is answered only by a `reject` (W-38), so it settles on the
// Snapshots that follow (decision 91).

import type { AutoplayRequest, Events, GameSdk } from "./client-types.ts";
import { ControllerError, type ControllerErrorReason } from "./errors.ts";
import type { GameMessage } from "./game-messages.ts";
import type { Money } from "./money.ts";
import { CONTROLLER_SCHEMA } from "./vocabulary.ts";
import type { OkMessage, RejectMessage } from "./wrapper-messages.ts";

/** The most commands pending at once (decision 43). */
export const MAX_PENDING = 8;

/**
 * How long a command waits for its answer: at least the 30 s of the Wrapper's
 * confirm of a raised stake, so a confirm never ends as `timeout` (W-106).
 * `autoplay` waits for the player in the Wrapper's dialog, without a limit.
 */
export const COMMAND_TIMEOUT_MS = 35_000;

type Snapshot = Events["snapshot"];

type Pending = {
  readonly hud: boolean;
  readonly settle: (reason?: ControllerErrorReason, detail?: string) => void;
  /** A start's amount, for `stale`'s explanation (decision 33). */
  readonly amount?: string;
  /** A pick while not granted: settled by the Snapshots (decision 91). */
  readonly pick?: NotGrantedPick;
};

type NotGrantedPick = {
  readonly roundId: string | undefined;
  readonly step: number;
  readonly option: number;
};

type SendExtra = {
  readonly timeout?: boolean;
  readonly amount?: string;
  readonly pick?: NotGrantedPick;
};

export type CommandsContext = {
  readonly post: (message: GameMessage) => void;
  readonly granted: () => boolean;
  readonly snapshot: () => Snapshot | undefined;
  readonly money: () => Money | undefined;
  readonly setTimeout: (callback: () => void, ms: number) => unknown;
  readonly clearTimeout: (handle: unknown) => void;
  /** Explains a refusal, with `debug` on. */
  readonly refused: (command: string, error: ControllerError) => void;
};

export type Commands = Pick<
  GameSdk,
  "setStake" | "start" | "cashOut" | "pick" | "revealed" | "autoplay"
> & {
  readonly answer: (message: OkMessage | RejectMessage) => void;
  readonly snapshot: (snapshot: Snapshot) => void;
  /** The grant was withdrawn: pending HUD commands reject `not_granted`. */
  readonly withdraw: () => void;
  readonly close: () => void;
};

const S = CONTROLLER_SCHEMA;

// Command ids count across the page, not per `connect`: a client connected
// again never reuses an id the Wrapper may still hold as pending.
let counter = 0;

/** What a not-granted pick's round shows for its step, if anything yet. */
const pickOutcome = (
  snapshot: Snapshot,
  pick: NotGrantedPick,
): "landed" | "superseded" | undefined => {
  if (snapshot.roundId !== pick.roundId) return "superseded";
  if (snapshot.presentation !== "steps") return undefined;
  const step = snapshot.config.steps.find(each => each.index === pick.step);
  if (step?.selectedIndex === undefined) return undefined;
  return step.selectedIndex === pick.option ? "landed" : "superseded";
};

export const createCommands = (context: CommandsContext): Commands => {
  const pending = new Map<string, Pending>();
  let closed = false;

  const refuse = (
    command: string,
    reason: ControllerErrorReason,
    detail?: string,
  ): Promise<never> => {
    const error = new ControllerError(reason, detail);
    context.refused(command, error);
    return Promise.reject(error);
  };

  /** Sends `build(id)` and waits for its answer. */
  const send = (
    command: string,
    hud: boolean,
    build: (id: string) => GameMessage,
    extra: SendExtra = {},
  ): Promise<void> => {
    if (closed) return refuse(command, "closed");
    if (hud && !context.granted()) return refuse(command, "not_granted");
    if (pending.size >= MAX_PENDING) {
      return refuse(
        command,
        "timeout",
        `${MAX_PENDING} commands are already pending`,
      );
    }
    counter += 1;
    const id = `c${counter.toString(36)}`;
    return new Promise<void>((resolve, reject) => {
      let timer: unknown;
      const settle = (
        reason?: ControllerErrorReason,
        detail?: string,
      ): void => {
        if (!pending.delete(id)) return;
        context.clearTimeout(timer);
        if (reason === undefined) {
          resolve();
          return;
        }
        const error = new ControllerError(reason, detail);
        context.refused(command, error);
        reject(error);
      };
      pending.set(id, {
        hud,
        settle,
        ...(extra.amount === undefined ? {} : { amount: extra.amount }),
        ...(extra.pick === undefined ? {} : { pick: extra.pick }),
      });
      if (extra.timeout !== false) {
        timer = context.setTimeout(() => {
          settle("timeout");
        }, COMMAND_TIMEOUT_MS);
      }
      context.post(build(id));
    });
  };

  // The armed stake's text, for `stale`'s explanation (decision 33).
  const staleDetail = (amount: string): string | undefined => {
    const money = context.money();
    if (money === undefined) return undefined;
    const asked =
      money.stakes.find(each => each.value === amount)?.formatted ?? amount;
    const armed = money.armed?.formatted ?? "none";
    return `stake ${asked} is not the armed stake ${armed}; call setStake first`;
  };

  return Object.freeze({
    setStake: (amount: string) =>
      send("setStake", true, id => ({ schema: S, type: "stake", id, amount })),
    start: (amount: string) =>
      send("start", true, id => ({ schema: S, type: "start", id, amount }), {
        amount,
      }),
    cashOut: () =>
      send("cashOut", true, id => ({ schema: S, type: "cashout", id })),
    autoplay: (request: AutoplayRequest) =>
      send(
        "autoplay",
        true,
        id => ({
          schema: S,
          type: "autoplay",
          id,
          rounds: request.rounds,
          ...(request.lossLimit === undefined
            ? {}
            : { lossLimit: request.lossLimit }),
          ...(request.winLimit === undefined
            ? {}
            : { winLimit: request.winLimit }),
          ...(request.stopOnWin === undefined
            ? {}
            : { stopOnWin: request.stopOnWin }),
        }),
        { timeout: false },
      ),
    pick: (step: number, option: number) =>
      send(
        "pick",
        false,
        id => ({
          schema: S,
          type: "action",
          id,
          verb: "pick",
          args: { step, option },
        }),
        context.granted()
          ? {}
          : { pick: { roundId: context.snapshot()?.roundId, step, option } },
      ),
    revealed: (roundId?: string) => {
      const round = roundId === undefined ? {} : { roundId };
      if (!context.granted()) {
        if (closed) return refuse("revealed", "closed");
        context.post({ schema: S, type: "revealed", ...round });
        return Promise.resolve();
      }
      return send("revealed", true, id => ({
        schema: S,
        type: "revealed",
        ...round,
        id,
      }));
    },
    answer: (message: OkMessage | RejectMessage): void => {
      const command = pending.get(message.id);
      // A not-granted pick's `reject` settles it; its `ok` never comes.
      if (command === undefined) return;
      if (message.type === "ok") {
        if (command.pick === undefined) command.settle();
        return;
      }
      command.settle(
        message.reason,
        message.reason === "stale" && command.amount !== undefined
          ? staleDetail(command.amount)
          : undefined,
      );
    },
    snapshot: (snapshot: Snapshot): void => {
      for (const command of pending.values()) {
        if (command.pick === undefined) continue;
        const outcome = pickOutcome(snapshot, command.pick);
        if (outcome === "landed") command.settle();
        else if (outcome === "superseded") command.settle("superseded");
      }
    },
    withdraw: (): void => {
      for (const command of pending.values()) {
        if (command.hud) command.settle("not_granted");
      }
    },
    close: (): void => {
      closed = true;
      for (const command of pending.values()) command.settle("closed");
    },
  });
};
