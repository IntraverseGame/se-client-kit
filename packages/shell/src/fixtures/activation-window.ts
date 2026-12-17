// Test-only: a fake Wrapper window for W-106's platform port
// (dom-activation.ts): `userActivation` the test sets, the silent consumers
// scripted to consume, throw, reject, or keep the activation, the document's
// listeners the test fires, manual timers on its clock, and an optional
// permissions policy.

import type { ActivationPort } from "../controller-hud-types.ts";
import {
  type ActivationEvent,
  type ActivationWindow,
  createDomActivation,
} from "../dom-activation.ts";

type Listener = (event: ActivationEvent) => void;

export type FakeWindow = ActivationWindow & {
  user: { isActive: boolean } | undefined;
  calls: string[];
  fire: (
    type: string,
    isTrusted?: boolean,
    event?: Omit<ActivationEvent, "isTrusted" | "type">,
  ) => void;
  /** Runs the timers due at `now`. */
  runTimers: () => void;
  /** The clock the port reads; the test moves it. */
  now: number;
};

export const createWindow = (consumers: {
  payment?: "consumes" | "throws" | "rejects" | "keeps";
  share?: "consumes" | "throws" | "rejects" | "keeps";
  /** The features the document's permissions policy allows. */
  allowed?: readonly string[];
}): FakeWindow => {
  const listeners = new Map<string, Set<Listener>>();
  const timers = new Map<number, { run: () => void; at: number }>();
  let handles = 0;
  const { allowed } = consumers;
  const calls: string[] = [];
  const act = (kind: string | undefined, name: string): unknown => {
    calls.push(name);
    if (kind === "throws") throw new Error("SecurityError");
    if (kind === "consumes" && win.user) win.user.isActive = false;
    return kind === "rejects" || kind === "consumes"
      ? Promise.reject(new TypeError("unsupported"))
      : Promise.resolve();
  };
  const win: FakeWindow = {
    user: { isActive: true },
    calls,
    navigator: {
      get userActivation() {
        return win.user;
      },
      ...(consumers.share === undefined
        ? {}
        : { share: () => act(consumers.share, "share") }),
    },
    ...(consumers.payment === undefined
      ? {}
      : {
          PaymentRequest: class {
            constructor(
              methods: readonly { readonly supportedMethods: string }[],
            ) {
              calls.push(`new ${methods[0]?.supportedMethods ?? ""}`);
              if (consumers.payment === "throws")
                throw new Error("SecurityError");
            }
            readonly show = (): unknown => act(consumers.payment, "show");
          },
        }),
    document: {
      ...(allowed === undefined
        ? {}
        : {
            permissionsPolicy: {
              allowsFeature: feature => allowed.includes(feature),
            },
          }),
      addEventListener: (type, listener) => {
        listeners.set(type, (listeners.get(type) ?? new Set()).add(listener));
      },
      removeEventListener: (type, listener) => {
        listeners.get(type)?.delete(listener);
      },
    },
    setTimeout: (run, delayMs) => {
      handles += 1;
      timers.set(handles, { run, at: win.now + delayMs });
      return handles;
    },
    clearTimeout: handle => {
      if (handle !== undefined) timers.delete(handle);
    },
    fire: (type, isTrusted = true, event = {}) => {
      for (const listener of listeners.get(type) ?? []) {
        listener({ ...event, type, isTrusted });
      }
    },
    now: 0,
    runTimers: () => {
      for (const [handle, timer] of timers) {
        if (timer.at > win.now) continue;
        timers.delete(handle);
        timer.run();
      }
    },
  };
  return win;
};

/** The port over `win`, its self-check failures pushed to `failed`. */
export const port = (win: FakeWindow, failed: string[] = []): ActivationPort =>
  createDomActivation({
    window: win,
    now: () => win.now,
    onSelfCheckFailed: () => {
      failed.push("failed");
    },
  });
