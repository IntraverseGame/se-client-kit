// Test-only: a bridge over the fake game with the HUD's ports (W-104 to W-112):
// a fake activation, the Wrapper's state as a mutable record, recorded calls,
// and a manual clock. No real clock, timer, or DOM.

import type {
  ControllerBridge,
  ControllerBridgeOptions,
} from "../controller-bridge.ts";
import type {
  ActivationPort,
  HudAutoplayRequest,
  HudOptions,
  HudState,
} from "../controller-hud-types.ts";
import {
  type Amount,
  CONTROLLER_SCHEMA,
  type Money,
  ROUND_STATUSES,
} from "../controller-protocol.ts";
import { createFakeGame, type FakeGame, mount } from "./fake-game.ts";
import { createWallClock, type WallClock } from "./wall-clock.ts";

export type FakeActivation = ActivationPort & {
  active: boolean;
  wrapperMark: boolean;
  /** Whether `consume` clears `active` (the self-check passes). */
  consumes: boolean;
  supported: boolean;
  consumed: number;
  /** The Wrapper's presses so far, as `presses` reads them. */
  pressed: number;
  disposed: number;
};

export const createFakeActivation = (): FakeActivation => {
  const activation: FakeActivation = {
    active: true,
    wrapperMark: false,
    consumes: true,
    supported: true,
    consumed: 0,
    pressed: 0,
    disposed: 0,
    dispose: () => {
      activation.disposed += 1;
    },
    available: () => activation.supported,
    presses: () => activation.pressed,
    isActive: () => activation.active,
    marked: () => activation.wrapperMark,
    consume: () => {
      activation.consumed += 1;
      if (activation.consumes) activation.active = false;
      return !activation.active;
    },
  };
  return activation;
};

/** A deferred answer the test settles. */
export type Deferred<T> = {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
};

const deferred = <T>(): Deferred<T> => {
  const box: { resolve?: (value: T) => void } = {};
  const promise = new Promise<T>(done => {
    box.resolve = done;
  });
  return {
    promise,
    resolve: (value: T): void => {
      box.resolve?.(value);
    },
  };
};

export const amount = (value: string): Amount => ({
  value,
  formatted: `€${value}`,
});

/** A ladder of 100, 200, 500 base units, 100 armed. */
export const MONEY: Money = Object.freeze({
  stakes: [amount("100"), amount("200"), amount("500")],
  armed: amount("100"),
  payout: null,
  banked: null,
});

export type HudGame = FakeGame & {
  readonly clock: WallClock;
  readonly activation: FakeActivation;
  readonly state: { -readonly [K in keyof HudState]: HudState[K] };
  readonly armed: string[];
  readonly confirms: Deferred<boolean>[];
  readonly keepPlays: Deferred<boolean>[];
  readonly starts: Deferred<boolean>[];
  readonly cashOuts: Deferred<boolean>[];
  readonly autoplays: {
    request: HudAutoplayRequest;
    answer: Deferred<"started" | "cancelled">;
  }[];
  readonly grants: string[];
  readonly toasts: string[];
  /** Each withdrawal's reason, and each refusal's (D14). */
  readonly withdrawals: string[];
  readonly refused: string[];
  readonly blocked: () => number;
  /**
   * What the fake Wrapper's `arm` sends, as the Wrapper sends `money` with the
   * new `armed` before it returns; `granted` sets it to the bridge's.
   */
  readonly wiring: {
    money?: (money: Money) => void;
    /** What the fake Wrapper's `onGrant` does, as the real one sends `status`. */
    onGrant?: (grant: string) => void;
  };
};

/** A `hello` that declares `reveal` and `controls`, with an SDK. */
const SDK_CONTROLS = Object.freeze({
  toasts: "game",
  sdk: { name: "@intraverse/se-client-game-sdk-ts", version: "0.0.0" },
});

export const controlsHello = (
  controls: unknown = SDK_CONTROLS,
  capabilities: readonly string[] = ["inset", "turbo", "reveal", "controls"],
): Readonly<Record<string, unknown>> => ({
  schema: CONTROLLER_SCHEMA,
  type: "hello",
  presentations: ["steps"],
  statuses: [...ROUND_STATUSES],
  capabilities,
  controls,
});

export const createHudGame = (
  overrides: Partial<ControllerBridgeOptions> = {},
  withHud = true,
): HudGame => {
  const clock = createWallClock(Date.UTC(2026, 11, 17));
  const activation = createFakeActivation();
  const state: HudGame["state"] = {
    live: true,
    freeBetArmed: false,
    autoplayRunning: false,
    autoplayDialogOpen: false,
    cashOutOpen: true,
    balance: "1000",
    baseline: "100",
    minIntervalMs: 0,
  };
  const recorded = {
    armed: [] as string[],
    confirms: [] as Deferred<boolean>[],
    keepPlays: [] as Deferred<boolean>[],
    starts: [] as Deferred<boolean>[],
    cashOuts: [] as Deferred<boolean>[],
    autoplays: [] as HudGame["autoplays"][number][],
    grants: [] as string[],
    toasts: [] as string[],
    withdrawals: [] as string[],
    refused: [] as string[],
  };
  let blocked = 0;
  const wiring: HudGame["wiring"] = {};
  const hud: HudOptions = {
    mode: "real",
    unit: "EUR",
    decimals: 2,
    activation,
    state: () => ({ ...state }),
    arm: value => {
      recorded.armed.push(value);
      wiring.money?.({ ...MONEY, armed: amount(value) });
    },
    confirm: () => {
      const answer = deferred<boolean>();
      recorded.confirms.push(answer);
      return answer.promise;
    },
    keepPlaying: () => {
      const answer = deferred<boolean>();
      recorded.keepPlays.push(answer);
      return answer.promise;
    },
    start: () => {
      const answer = deferred<boolean>();
      recorded.starts.push(answer);
      return answer.promise;
    },
    cashOut: () => {
      const answer = deferred<boolean>();
      recorded.cashOuts.push(answer);
      return answer.promise;
    },
    autoplay: request => {
      const answer = deferred<"started" | "cancelled">();
      recorded.autoplays.push({ request, answer });
      return answer.promise;
    },
    onGrant: (grant, toasts, why) => {
      recorded.grants.push(grant);
      recorded.toasts.push(toasts);
      if (why !== undefined) recorded.withdrawals.push(why);
      wiring.onGrant?.(grant);
    },
    onRefused: reason => {
      recorded.refused.push(reason);
    },
  };
  const game = createFakeGame({
    clock,
    onBlocked: () => {
      blocked += 1;
    },
    ...(withHud ? { hud } : {}),
    ...overrides,
  });
  return {
    ...game,
    ...recorded,
    clock,
    activation,
    state,
    blocked: () => blocked,
    wiring,
  };
};

/** Mounts, sends the controls `hello` and the ack, gives `money`; clears. */
export const granted = (
  overrides: Partial<ControllerBridgeOptions> = {},
): HudGame & { readonly bridge: ControllerBridge } => {
  const game = createHudGame(overrides);
  const bridge = mount(game);
  game.wiring.money = bridge.money;
  bridge.money(MONEY);
  game.send(controlsHello());
  game.send({ schema: CONTROLLER_SCHEMA, type: "controlsAck" });
  game.posted.length = 0;
  return { ...game, bridge };
};

/** The messages posted, without their target origin. */
export const messages = (game: FakeGame): unknown[] =>
  game.posted.map(each => each.message);

const tick = (): Promise<void> => Promise.resolve();

/** Lets the bridge's `then` handlers run. */
export const flush = async (): Promise<void> => {
  await [1, 2, 3, 4, 5].reduce<Promise<void>>(
    previous => previous.then(tick),
    tick(),
  );
};
