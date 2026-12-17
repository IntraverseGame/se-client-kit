// A fake parent Wrapper for a studio's unit tests (RFC-013 decision 32): it
// answers the `hello`, grants or refuses, sends money and Snapshots, records
// what the game sends, and runs the SDK's timers on a manual clock. It is not
// the Wrapper: it checks nothing the game sends, so a test proves the game's
// own logic, not the Wrapper's rules.

import type { ConnectOptions, GameSdk } from "./client-types.ts";
import { connectWith } from "./connect.ts";
import type { GameMessage } from "./game-messages.ts";
import type { AutoplayPolicy, Money } from "./money.ts";
import type { PlatformMessage } from "./platform.ts";
import {
  CONTROLLER_SCHEMA,
  type RejectReason,
  type Status,
} from "./vocabulary.ts";
import type {
  SdkAnswer,
  SnapshotMessage,
  WrapperMessage,
} from "./wrapper-messages.ts";

/** How the fake Wrapper answers a `hello` that asks for `controls`. */
export type FakeWrapperOptions = {
  /**
   * `"grant"` (default): `controls` with `granted: true`; `"refuse"`: `granted:
   * false`; `"silent"`: no answer, as a Wrapper older than `controls`, so the
   * SDK falls back once the test advances the clock.
   */
  readonly answer?: "grant" | "refuse" | "silent";
  readonly toasts?: "game" | "wrapper";
  readonly mode?: "real" | "demo";
  readonly unit?: string;
  readonly decimals?: number;
  /** The version gate's answer. Default `{ status: "ok" }`. */
  readonly sdk?: SdkAnswer;
  /** The Wrapper's origin, given to the game as `parentOrigin`. */
  readonly origin?: string;
};

type WithoutEnvelope<M> = M extends unknown ? Omit<M, "schema"> : never;

export type FakeWrapper = {
  /** `connect`, in a frame of this fake Wrapper. */
  readonly connect: (options: ConnectOptions) => Promise<GameSdk>;
  /** Every message the game sent, in order. */
  readonly received: readonly GameMessage[];
  /** The last message of `type` the game sent. */
  readonly last: <T extends GameMessage["type"]>(
    type: T,
  ) => Extract<GameMessage, { readonly type: T }> | undefined;
  /** Sends the game any Wrapper message (the schema is added). */
  readonly send: (message: WithoutEnvelope<WrapperMessage>) => void;
  readonly snapshot: (snapshot: SnapshotMessage["snapshot"]) => void;
  readonly money: (money: Money) => void;
  readonly autoplayPolicy: (policy: AutoplayPolicy) => void;
  readonly status: (status: Status) => void;
  /** Accepts the command with `id`. */
  readonly ok: (id: string) => void;
  /** Refuses the command with `id`. */
  readonly reject: (id: string, reason: RejectReason) => void;
  /** Withdraws the grant, as the Wrapper does on a failed self-check. */
  readonly withdraw: () => void;
  /** Moves the manual clock on, running the SDK's timers that fall due. */
  readonly advance: (ms: number) => void;
  /** The SDK's console lines: its warnings, errors, and debug lines. */
  readonly console: {
    readonly warn: readonly unknown[][];
    readonly error: readonly unknown[][];
    readonly debug: readonly unknown[][];
  };
};

/** A fake parent Wrapper; give its `connect` to the game under test. */
export const createFakeWrapper = (
  options: FakeWrapperOptions = {},
): FakeWrapper => {
  const origin = options.origin ?? "https://wrapper.example";
  const parent = Object.freeze({});
  const received: GameMessage[] = [];
  const timers = new Map<
    number,
    { readonly at: number; readonly run: () => void }
  >();
  const lines = {
    warn: [] as unknown[][],
    error: [] as unknown[][],
    debug: [] as unknown[][],
  };
  let listener: ((event: PlatformMessage) => void) | undefined;
  let now = 0;
  let handles = 0;

  const deliver = (data: unknown): void => {
    listener?.({ source: parent, origin, data });
  };
  const send = (message: WithoutEnvelope<WrapperMessage>): void => {
    deliver({ schema: CONTROLLER_SCHEMA, ...message });
  };
  const sdk = options.sdk ?? { status: "ok" };

  // The answer to a `controls` hello, after the game's post returned, as a
  // browser delivers it.
  const answerHello = (message: GameMessage): void => {
    if (message.type !== "hello" || message.controls === undefined) return;
    if (options.answer === "silent") return;
    const answer: WithoutEnvelope<WrapperMessage> =
      options.answer === "refuse"
        ? { type: "controls", granted: false, sdk }
        : {
            type: "controls",
            granted: true,
            toasts: message.controls.toasts,
            mode: options.mode ?? "demo",
            unit: options.unit ?? "EUR",
            decimals: options.decimals ?? 2,
            sdk,
          };
    void Promise.resolve().then(() => {
      send(answer);
      return answer;
    });
  };

  const platform = {
    search: `?parentOrigin=${encodeURIComponent(origin)}`,
    parent,
    post: (message: unknown, targetOrigin: string): void => {
      if (targetOrigin !== origin) return;
      // A copy, as postMessage gives the parent.
      const copy = JSON.parse(JSON.stringify(message)) as GameMessage;
      received.push(copy);
      answerHello(copy);
    },
    listen: (next: (event: PlatformMessage) => void): (() => void) => {
      listener = next;
      return () => {
        listener = undefined;
      };
    },
    setTimeout: (run: () => void, ms: number): unknown => {
      handles += 1;
      timers.set(handles, { at: now + ms, run });
      return handles;
    },
    clearTimeout: (handle: unknown): void => {
      if (typeof handle === "number") timers.delete(handle);
    },
    console: {
      warn: (...data: readonly unknown[]): void => {
        lines.warn.push([...data]);
      },
      error: (...data: readonly unknown[]): void => {
        lines.error.push([...data]);
      },
      debug: (...data: readonly unknown[]): void => {
        lines.debug.push([...data]);
      },
    },
    page: { warned: false },
  };

  return Object.freeze({
    connect: (connectOptions: ConnectOptions) =>
      connectWith(platform, connectOptions),
    received,
    last: <T extends GameMessage["type"]>(type: T) =>
      received.findLast(
        (each): each is Extract<GameMessage, { readonly type: T }> =>
          each.type === type,
      ),
    send,
    snapshot: snapshot => {
      send({ type: "snapshot", snapshot });
    },
    money: money => {
      send({ type: "money", ...money });
    },
    autoplayPolicy: policy => {
      send({ type: "autoplayPolicy", ...policy });
    },
    status: status => {
      send({ type: "status", status });
    },
    ok: id => {
      send({ type: "ok", id });
    },
    reject: (id, reason) => {
      send({ type: "reject", id, reason });
    },
    withdraw: () => {
      send({ type: "controls", granted: false, sdk });
    },
    advance: (ms: number): void => {
      const until = now + ms;
      for (;;) {
        const due = [...timers]
          .filter(([, timer]) => timer.at <= until)
          .toSorted(([, a], [, b]) => a.at - b.at)[0];
        if (due === undefined) break;
        const [handle, timer] = due;
        timers.delete(handle);
        now = timer.at;
        timer.run();
      }
      now = until;
    },
    console: lines,
  });
};
