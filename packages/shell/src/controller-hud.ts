// The bridge's side of the HUD grant (W-104, W-107, W-110): the SDK version
// gate and the `controls` answer to a `hello` that declares `controls`, the
// grant in two phases (`controlsAck` within 5 s on the injected clock, else
// the game plays ungranted from that deadline, and a late ack withdraws the
// grant), the withdrawal when W-106's self-check fails, and `money`,
// `autoplayPolicy`, and `status` to a game whose grant took effect. A
// withdrawal sends the game nothing: the bridge closes, and the Wrapper
// reloads the frame ungranted. The commands' checks are
// controller-commands.ts's.

import type { Clock } from "@intraverse/se-client-play-client";

import { createCommands } from "./controller-commands.ts";
import type { HudOptions, WithdrawalReason } from "./controller-hud-types.ts";
import {
  sameMessage,
  moneyMessageOf,
  policyMessageOf,
  statusMessageOf,
} from "./controller-money.ts";
import {
  type AutoplayPolicyMessage,
  CONTROLLER_SCHEMA,
  type ControlsMessage,
  type GameAutoplayPolicy,
  type HelloMessage,
  type Money,
  type MoneyMessage,
  type RejectReason,
  type Status,
  type StatusMessage,
  type WrapperMessage,
} from "./controller-protocol.ts";
import { freeze } from "./freeze.ts";
import type { ParsedCommand } from "./game-message-hud.ts";
import { sdkGate, type SdkGateOptions } from "./sdk-gate.ts";

/** How long the Wrapper waits for `controlsAck` (W-104, decision 96). */
export const CONTROLS_ACK_DEADLINE_MS = 5000;

const UNIT = /^[A-Z0-9]{2,10}(?:-[A-Z0-9]{2,10})?$/u;

export type HudControllerOptions = {
  readonly hud: HudOptions | undefined;
  readonly gate: SdkGateOptions | undefined;
  readonly clock: Clock;
  readonly post: (message: WrapperMessage) => void;
  /**
   * The bridge goes on as W-38 says after a `hello`: with the grant in effect
   * (`money` first, W-107's order) or as an ungranted game.
   */
  readonly begin: (effective: boolean) => void;
  /** The grant was withdrawn: the bridge closes (D6). */
  readonly withdrawn: () => void;
};

/**
 * How the bridge goes on after the `controls` answer: `blocked` only for a
 * block by the configuration's policy; one by `PROTOCOL_FLOORS` begins as an
 * ungranted game, under the Wrapper's bar.
 */
export type HelloOutcome = "begin" | "wait" | "blocked";

export type HudController = {
  /** Answers a compatible `hello` that declares `controls`, after the gate. */
  readonly hello: (hello: HelloMessage) => HelloOutcome;
  readonly ack: () => void;
  readonly command: (parsed: ParsedCommand) => void;
  /** Whether the grant is in effect (W-104). */
  readonly effective: () => boolean;
  /** The activation read and consumption of a granted `action` (W-106). */
  readonly take: () => boolean;
  /** Takes a granted command in as pending (`false`: ignored). */
  readonly admit: (id: string) => boolean;
  /** Answers a pending command once: `ok`, or `reject` with `reason`. */
  readonly settle: (id: string, reason?: RejectReason) => void;
  /** At the grant's effect, before the `snapshot`: `money`, the policy. */
  readonly sendMoney: () => void;
  /** At the grant's effect, after the `layout`: `status` (toasts `"game"`). */
  readonly sendStatus: () => void;
  readonly money: (money: Money) => void;
  readonly autoplayPolicy: (policy: GameAutoplayPolicy) => void;
  readonly status: (status: Status) => void;
  /** Withdraws a grant in effect, once: the Wrapper's self-check failed. */
  readonly withdraw: () => void;
  readonly close: () => void;
};

type Phase = "none" | "awaiting-ack" | "effective" | "ungranted" | "closed";

/** Whether `hud` can grant the game that sent `hello` (W-104). */
const grantable = (hud: HudOptions, hello: HelloMessage): boolean => {
  const { unit, decimals, activation } = hud;
  return (
    hello.capabilities?.includes("reveal") === true &&
    UNIT.test(unit) &&
    Number.isSafeInteger(decimals) &&
    decimals >= 0 &&
    decimals <= 77 &&
    activation.available()
  );
};

export const createHudController = (
  options: HudControllerOptions,
): HudController => {
  const { hud, clock, post } = options;
  let phase: Phase = "none";
  let toasts: "game" | "wrapper" = "wrapper";
  let deadline: unknown;
  let deadlinePassed = false;
  // `status` waits for the `snapshot` and `layout` of the grant's effect (W-107).
  let begun = false;
  let money: MoneyMessage | undefined;
  let sentMoney: MoneyMessage | undefined;
  let policy: AutoplayPolicyMessage | undefined;
  let sentPolicy: AutoplayPolicyMessage | undefined;
  let status: StatusMessage | undefined;
  let sentStatus: StatusMessage | undefined;

  // A command's answer: `ok`, or `reject` with `reason`.
  const answerTo = (id: string, reason?: RejectReason): void => {
    post(
      freeze(
        reason === undefined
          ? { schema: CONTROLLER_SCHEMA, type: "ok", id }
          : { schema: CONTROLLER_SCHEMA, type: "reject", id, reason },
      ),
    );
  };

  const sendPolicy = (): void => {
    if (
      phase === "effective" &&
      sentMoney !== undefined &&
      policy !== undefined &&
      !sameMessage(policy, sentPolicy)
    ) {
      sentPolicy = policy;
      post(policy);
    }
  };

  const sendMoney = (): void => {
    if (phase !== "effective" || money === undefined) return;
    if (!sameMessage(money, sentMoney)) {
      sentMoney = money;
      post(money);
    }
    sendPolicy();
  };

  const sendStatus = (): void => {
    if (!begun || phase !== "effective" || toasts !== "game") return;
    const next = status ?? statusMessageOf("none");
    if (next === undefined || sameMessage(next, sentStatus)) return;
    sentStatus = next;
    post(next);
  };

  // No grant from here on: the Wrapper's presses are its own again.
  const release = (): void => {
    hud?.activation.dispose();
  };

  const withdraw = (why: WithdrawalReason): void => {
    phase = "closed";
    hud?.onGrant?.("withdrawn", toasts, why);
    options.withdrawn();
  };

  const commands =
    hud === undefined
      ? undefined
      : createCommands({
          hud,
          now: clock.now,
          answer: answerTo,
          money: () => sentMoney,
          policy: () => sentPolicy,
          withdraw: () => {
            withdraw("self-check");
          },
          effective: () => phase === "effective",
        });

  const hello = (message: HelloMessage): HelloOutcome => {
    const { controls } = message;
    if (controls === undefined) {
      release();
      return "begin";
    }
    const { answer, cover } = sdkGate(controls.sdk, options.gate);
    if (
      hud === undefined ||
      answer.status === "blocked" ||
      !grantable(hud, message)
    ) {
      post(
        freeze({
          schema: CONTROLLER_SCHEMA,
          type: "controls",
          granted: false,
          sdk: answer,
        }),
      );
      phase = "ungranted";
      release();
      // Only the configuration's block covers the game (D7).
      return cover ? "blocked" : "begin";
    }
    ({ toasts } = controls);
    const { mode, unit, decimals } = hud;
    const granted: ControlsMessage = freeze({
      schema: CONTROLLER_SCHEMA,
      type: "controls",
      granted: true,
      toasts,
      mode,
      unit,
      decimals,
      sdk: answer,
    });
    post(granted);
    phase = "awaiting-ack";
    deadline = clock.setTimeout(() => {
      if (phase !== "awaiting-ack") return;
      deadlinePassed = true;
      phase = "ungranted";
      release();
      options.begin(false);
    }, CONTROLS_ACK_DEADLINE_MS);
    return "wait";
  };

  return freeze({
    hello,
    ack: (): void => {
      if (phase === "awaiting-ack") {
        clock.clearTimeout(deadline);
        phase = "effective";
        hud?.onGrant?.("effective", toasts);
        begun = true;
        options.begin(true);
      } else if (phase === "ungranted" && deadlinePassed) {
        // A late ack: the game thinks it is granted; the frame reloads.
        withdraw("late-ack");
      }
    },
    command: (parsed: ParsedCommand): void => {
      if (phase === "effective" && commands !== undefined) {
        commands.run(parsed);
        return;
      }
      // From a game whose grant is not in effect: the envelope alone decides.
      answerTo(parsed.id, "not_granted");
    },
    effective: (): boolean => phase === "effective",
    take: (): boolean => commands?.take() ?? false,
    admit: (id: string): boolean => commands?.admit(id) ?? false,
    settle: (id: string, reason?: RejectReason): void => {
      commands?.settle(id, reason);
    },
    sendMoney,
    sendStatus,
    // A value that fails its check leaves the last one, already sent.
    money: (next: Money): void => {
      money = moneyMessageOf(next) ?? money;
      sendMoney();
    },
    autoplayPolicy: (next: GameAutoplayPolicy): void => {
      policy = policyMessageOf(next) ?? policy;
      sendPolicy();
    },
    status: (next: Status): void => {
      status = statusMessageOf(next) ?? status;
      sendStatus();
    },
    withdraw: (): void => {
      if (phase === "effective") withdraw("self-check");
    },
    // The bridge closed: the grant ends with it, and nothing is sent.
    close: (): void => {
      clock.clearTimeout(deadline);
      phase = "closed";
      release();
    },
  });
};
