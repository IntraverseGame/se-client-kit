// `connect` (RFC-013 section F, decisions 35, 49, 83, 88, 89, 96; ADR-024):
// the parent origin, the fallback in tiers, the grant in two phases, the
// events, and the commands. It settles on the Wrapper's first message after
// any `hello`: a `controls` as it says (a granted one after the SDK posted
// `controlsAck`), any other message as not granted; with nothing by the last
// tier's timeout, not granted. A later `controls` with `granted: false`
// withdraws a grant it resolved; any other later `controls` is ignored.

import type {
  ConnectOptions,
  Events,
  GameSdk,
  Grant,
  SdkGate,
} from "./client-types.ts";
import { createCommands } from "./commands.ts";
import type { GameMessage } from "./game-messages.ts";
import { helloTiers, SDK_IDENTITY } from "./hello.ts";
import { parentOriginOf } from "./parent-origin.ts";
import {
  browserPlatform,
  type Platform,
  type PlatformMessage,
} from "./platform.ts";
import { createSoundWatch } from "./sound-watch.ts";
import { CONTROLLER_SCHEMA } from "./vocabulary.ts";
import type { ControlsMessage, WrapperMessage } from "./wrapper-messages.ts";
import { parseWrapperMessage } from "./wrapper-parse.ts";

/** Each tier's wait for the Wrapper's first message, by default. */
export const DEFAULT_TIMEOUT_MS = 2000;

const NOT_GRANTED: Grant = Object.freeze({
  granted: false,
  mode: null,
  unit: null,
  decimals: null,
  sdk: null,
});

const gateOf = (controls: ControlsMessage): SdkGate =>
  Object.freeze({
    status: controls.sdk.status,
    requiredFrom: controls.sdk.requiredFrom ?? null,
    advisory: controls.sdk.advisory ?? null,
  });

const grantOf = (
  controls: ControlsMessage & { readonly granted: true },
): Grant =>
  Object.freeze({
    granted: true,
    mode: controls.mode,
    unit: controls.unit,
    decimals: controls.decimals,
    sdk: gateOf(controls),
  });

type Listener = (value: never) => void;

// The `grantWithdrawn` event carries no value.
const NOTHING: Events["grantWithdrawn"] = void 0;
const noop = (): void => {};

/** `connect` over an injected platform; `/testing` uses it. */
export const connectWith = (
  platform: Platform,
  options: ConnectOptions,
): Promise<GameSdk> => {
  const log = (...data: readonly unknown[]): void => {
    if (options.debug === true)
      platform.console.debug("[se-client-game-sdk]", ...data);
  };
  const origin = parentOriginOf(platform.search, platform.ancestorOrigins);
  let grant = NOT_GRANTED;
  let money: Events["money"] | undefined;
  const latest = new Map<keyof Events, unknown>();
  const listeners = new Map<keyof Events, Set<Listener>>();

  const emit = <E extends keyof Events>(event: E, value: Events[E]): void => {
    latest.set(event, value);
    for (const listener of listeners.get(event) ?? []) {
      (listener as (value: Events[E]) => void)(value);
    }
  };

  const post = (message: GameMessage): void => {
    if (origin === undefined) return;
    log("→", message);
    platform.post(message, origin);
  };

  const commands = createCommands({
    post,
    granted: () => grant.granted,
    snapshot: () => latest.get("snapshot") as Events["snapshot"] | undefined,
    money: () => money,
    setTimeout: platform.setTimeout,
    clearTimeout: platform.clearTimeout,
    refused: (command, error) => {
      log(`${command} rejected: ${error.message} (${error.docs})`);
    },
  });

  // The report of audio that stayed blocked (RFC-012).
  const soundWatch = createSoundWatch(platform, options, post, () => grant);

  const route = (message: WrapperMessage): void => {
    switch (message.type) {
      case "controls": {
        if (!message.granted && grant.granted) {
          grant = Object.freeze({ ...NOT_GRANTED, sdk: grant.sdk });
          commands.withdraw();
          emit("grantWithdrawn", NOTHING);
        }
        return;
      }
      case "ok":
      case "reject": {
        commands.answer(message);
        return;
      }
      case "snapshot": {
        emit("snapshot", message.snapshot);
        commands.snapshot(message.snapshot);
        return;
      }
      case "money": {
        const { schema: _schema, type: _type, ...value } = message;
        money = value;
        emit("money", value);
        return;
      }
      case "autoplayPolicy": {
        const { schema: _schema, type: _type, ...value } = message;
        emit("autoplayPolicy", value);
        return;
      }
      case "status": {
        emit("status", message.status);
        return;
      }
      case "layout": {
        emit("layout", message.insetBottom);
        return;
      }
      case "settings": {
        emit("settings", message.turbo);
        return;
      }
      case "sound": {
        emit("sound", message.on);
        soundWatch.heard(message.on);
        return;
      }
      default: {
        emit("rounds", message.depth);
      }
    }
  };

  let unlisten = noop;
  let timer: unknown;

  const sdk: GameSdk = Object.freeze({
    get grant(): Grant {
      return grant;
    },
    setStake: commands.setStake,
    start: commands.start,
    cashOut: commands.cashOut,
    pick: commands.pick,
    revealed: commands.revealed,
    autoplay: commands.autoplay,
    setSound: (on: boolean): void => {
      if (grant.granted || !options.capabilities.includes("sound")) {
        log("setSound ignored: it needs the sound capability and no HUD grant");
        return;
      }
      post({ schema: CONTROLLER_SCHEMA, type: "sound", on });
    },
    on: <E extends keyof Events>(
      event: E,
      listener: (value: Events[E]) => void,
    ): (() => void) => {
      const set = listeners.get(event) ?? new Set<Listener>();
      listeners.set(event, set);
      set.add(listener as Listener);
      if (latest.has(event)) listener(latest.get(event) as Events[E]);
      return () => {
        set.delete(listener as Listener);
      };
    },
    close: (): void => {
      unlisten();
      platform.clearTimeout(timer);
      commands.close();
      soundWatch.close();
    },
  });

  if (origin === undefined) {
    log(
      "talking to nobody: the frame URL's parentOrigin is missing, repeated, invalid, or not the reported parent",
    );
    return Promise.resolve(sdk);
  }

  return new Promise<GameSdk>(resolve => {
    const tiers = helloTiers(options);
    let settled = false;
    const settle = (next: Grant): void => {
      settled = true;
      platform.clearTimeout(timer);
      grant = next;
      resolve(sdk);
    };

    // The gate's console lines (decision 83): never that a later version exists.
    const answered = (controls: ControlsMessage): void => {
      const gate = gateOf(controls);
      const advisory = gate.advisory === null ? "" : ` (${gate.advisory})`;
      const sdkName = `${SDK_IDENTITY.name}@${SDK_IDENTITY.version}`;
      if (gate.status === "blocked") {
        platform.console.error(
          `${sdkName} is blocked by this Wrapper${advisory}: the game plays without its HUD.`,
        );
      } else if (gate.status === "deprecated" && !platform.page.warned) {
        platform.page.warned = true;
        platform.console.warn(
          `${sdkName} is deprecated: this Wrapper blocks it from ${gate.requiredFrom ?? "a date it names"}${advisory}.`,
        );
      }
      if (controls.granted && gate.status !== "blocked") {
        post({ schema: CONTROLLER_SCHEMA, type: "controlsAck" });
        settle(grantOf(controls));
      } else {
        settle(Object.freeze({ ...NOT_GRANTED, sdk: gate }));
      }
    };

    const onMessage = (event: PlatformMessage): void => {
      if (event.source !== platform.parent || event.origin !== origin) return;
      const message = parseWrapperMessage(event.data);
      log(
        "←",
        message ?? event.data,
        message === undefined ? "(ignored: not se.controller/1)" : "",
      );
      if (message === undefined) return;
      if (settled) {
        route(message);
        return;
      }
      if (message.type === "controls") {
        answered(message);
        return;
      }
      settle(NOT_GRANTED);
      route(message);
    };

    const next = (tier: number): void => {
      const hello = tiers[tier];
      if (hello === undefined) {
        log("no answer from the Wrapper: playing without the HUD");
        settle(NOT_GRANTED);
        return;
      }
      post(hello);
      timer = platform.setTimeout(() => {
        if (!settled) next(tier + 1);
      }, options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    };

    unlisten = platform.listen(onMessage);
    next(0);
  });
};

/**
 * Connects the game to the Wrapper that embeds it: sends its `hello`, falls
 * back in tiers on an older Wrapper, and settles with the grant (never
 * rejects). Draw your own HUD only while `sdk.grant.granted`; otherwise play as
 * an ordinary game under the Wrapper's bar.
 *
 * @example
 *   ```ts
 *   const sdk = await connect({
 *     capabilities: ["reveal", "controls"],
 *     presentations: ["steps"],
 *     statuses: ROUND_STATUSES,
 *   });
 *   ```;
 */
export const connect = (options: ConnectOptions): Promise<GameSdk> =>
  connectWith(browserPlatform(), options);
