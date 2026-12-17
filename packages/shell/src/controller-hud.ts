// The bridge's side of the HUD grant (W-104, W-107, W-110): the SDK version
// gate and the `controls` answer to a `hello` that declares `controls`, the
// grant in two phases (`controlsAck` within 5 s on the injected clock, else
// the game plays ungranted from that deadline, and a late ack withdraws the
// grant once), the withdrawal when W-106's self-check fails, and `money`,
// `autoplayPolicy`, and `status` to a game whose grant took effect. The
// commands' checks are controller-commands.ts's.

import type { Clock } from "@intraverse/se-client-play-client";

import { createCommands } from "./controller-commands.ts";
import type { HudOptions } from "./controller-hud-types.ts";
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
  type SdkAnswer,
  type Status,
  type StatusMessage,
  type WrapperMessage,
} from "./controller-protocol.ts";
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
  /** The grant was withdrawn after it took effect: `layout` and `settings`. */
  readonly withdrawn: () => void;
  /** How many starts may be in flight (W-105, step 4). */
  readonly depth: () => number;
};

/** How the bridge goes on after the `controls` answer. */
export type HelloOutcome = "begin" | "wait" | "blocked";

export type HudController = {
  /** Answers a compatible `hello` that declares `controls`, after the gate. */
  readonly hello: (hello: HelloMessage) => HelloOutcome;
  readonly ack: () => void;
  readonly command: (parsed: ParsedCommand) => void;
  /** Whether the grant is in effect (W-104). */
  readonly effective: () => boolean;
  /** The activation read of a granted `action` (W-105, W-106). */
  readonly read: () => boolean;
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
  /** Withdraws a grant in effect, once (W-104, W-106). */
  readonly withdraw: () => void;
  readonly close: () => void;
};

type Phase = "none" | "awaiting-ack" | "effective" | "ungranted";

export const createHudController = (
  options: HudControllerOptions,
): HudController => {
  const { hud, clock, post } = options;
  let phase: Phase = "none";
  let toasts: "game" | "wrapper" = "wrapper";
  let answer: SdkAnswer = Object.freeze({ status: "ok" });
  let deadline: unknown;
  let deadlinePassed = false;
  let withdrawnOnce = false;
  let money: MoneyMessage | undefined;
  let sentMoney: MoneyMessage | undefined;
  let policy: AutoplayPolicyMessage | undefined;
  let sentPolicy: AutoplayPolicyMessage | undefined;
  let status: StatusMessage | undefined;
  let sentStatus: StatusMessage | undefined;

  const refuse = (): void => {
    const message: ControlsMessage = Object.freeze({
      schema: CONTROLLER_SCHEMA,
      type: "controls",
      granted: false,
      sdk: answer,
    });
    post(message);
  };

  const sendPolicy = (): void => {
    if (phase !== "effective" || sentMoney === undefined) return;
    if (policy === undefined || sameMessage(policy, sentPolicy)) return;
    sentPolicy = policy;
    post(policy);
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
    if (phase !== "effective" || toasts !== "game") return;
    const next = status ?? statusMessageOf("none");
    if (next === undefined || sameMessage(next, sentStatus)) return;
    sentStatus = next;
    post(next);
  };

  const withdraw = (): void => {
    if (phase !== "effective" || withdrawnOnce) return;
    withdrawnOnce = true;
    phase = "ungranted";
    refuse();
    hud?.onGrant?.("withdrawn", toasts);
    options.withdrawn();
  };

  const commands =
    hud === undefined
      ? undefined
      : createCommands({
          hud,
          now: clock.now,
          answer: (id, reason) => {
            post(
              reason === undefined
                ? Object.freeze({ schema: CONTROLLER_SCHEMA, type: "ok", id })
                : Object.freeze({
                    schema: CONTROLLER_SCHEMA,
                    type: "reject",
                    id,
                    reason,
                  }),
            );
          },
          money: () => sentMoney,
          policy: () => sentPolicy,
          depth: options.depth,
          withdraw,
        });

  const grantable = (hello: HelloMessage): boolean => {
    if (hud === undefined) return false;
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

  const hello = (message: HelloMessage): HelloOutcome => {
    const { controls } = message;
    if (controls === undefined) return "begin";
    answer = sdkGate(controls.sdk, options.gate);
    if (answer.status === "blocked" || !grantable(message)) {
      refuse();
      phase = "ungranted";
      return answer.status === "blocked" ? "blocked" : "begin";
    }
    ({ toasts } = controls);
    const granted: ControlsMessage = Object.freeze({
      schema: CONTROLLER_SCHEMA,
      type: "controls",
      granted: true,
      toasts,
      mode: hud?.mode ?? "real",
      unit: hud?.unit ?? "",
      decimals: hud?.decimals ?? 0,
      sdk: answer,
    });
    post(granted);
    phase = "awaiting-ack";
    deadline = clock.setTimeout(() => {
      if (phase !== "awaiting-ack") return;
      deadlinePassed = true;
      phase = "ungranted";
      options.begin(false);
    }, CONTROLS_ACK_DEADLINE_MS);
    return "wait";
  };

  return Object.freeze({
    hello,
    ack: (): void => {
      if (phase === "awaiting-ack") {
        clock.clearTimeout(deadline);
        phase = "effective";
        hud?.onGrant?.("effective", toasts);
        options.begin(true);
      } else if (phase === "ungranted" && deadlinePassed && !withdrawnOnce) {
        // A late ack: the grant is withdrawn, once; later ones are ignored.
        withdrawnOnce = true;
        refuse();
      }
    },
    command: (parsed: ParsedCommand): void => {
      if (phase === "effective" && commands !== undefined) {
        commands.run(parsed);
        return;
      }
      // From a game whose grant is not in effect: the envelope alone decides.
      post(
        Object.freeze({
          schema: CONTROLLER_SCHEMA,
          type: "reject",
          id: parsed.id,
          reason: "not_granted",
        }),
      );
    },
    effective: (): boolean => phase === "effective",
    read: (): boolean => commands?.read() ?? false,
    admit: (id: string): boolean => commands?.admit(id) ?? false,
    settle: (id: string, reason?: RejectReason): void => {
      commands?.settle(id, reason);
    },
    sendMoney,
    sendStatus,
    money: (next: Money): void => {
      const message = moneyMessageOf(next);
      if (message === undefined) return;
      money = message;
      sendMoney();
    },
    autoplayPolicy: (next: GameAutoplayPolicy): void => {
      const message = policyMessageOf(next);
      if (message === undefined) return;
      policy = message;
      sendPolicy();
    },
    status: (next: Status): void => {
      const message = statusMessageOf(next);
      if (message === undefined) return;
      status = message;
      sendStatus();
    },
    withdraw,
    close: (): void => {
      clock.clearTimeout(deadline);
    },
  });
};
