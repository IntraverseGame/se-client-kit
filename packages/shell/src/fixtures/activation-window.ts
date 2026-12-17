// Test-only: a fake Wrapper window for W-106's platform port
// (dom-activation.ts): `userActivation` the test sets, the silent consumers
// scripted to consume, throw, reject, or keep the activation, the document's
// listeners the test fires, manual timers, and a clock.

import {
  type ActivationEvent,
  type ActivationWindow,
  createDomActivation,
  type DomActivation,
} from "../dom-activation.ts";

type Listener = (event: ActivationEvent) => void;

export type FakeWindow = ActivationWindow & {
  user: { isActive: boolean } | undefined;
  calls: string[];
  fire: (
    type: string,
    isTrusted?: boolean,
    event?: Omit<ActivationEvent, "isTrusted">,
  ) => void;
  runTimers: () => void;
  /** The clock the port reads; the test moves it. */
  now: number;
};

export const createWindow = (consumers: {
  payment?: "consumes" | "throws" | "rejects" | "keeps";
  share?: "consumes" | "throws" | "rejects" | "keeps";
}): FakeWindow => {
  const listeners = new Map<string, Set<Listener>>();
  const timers: (() => void)[] = [];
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
      addEventListener: (type, listener) => {
        listeners.set(type, (listeners.get(type) ?? new Set()).add(listener));
      },
      removeEventListener: (type, listener) => {
        listeners.get(type)?.delete(listener);
      },
    },
    setTimeout: callback => {
      timers.push(callback);
      return timers.length;
    },
    fire: (type, isTrusted = true, event = {}) => {
      for (const listener of listeners.get(type) ?? []) {
        listener({ ...event, isTrusted });
      }
    },
    now: 0,
    runTimers: () => {
      for (const timer of timers.splice(0)) timer();
    },
  };
  return win;
};

/** The port over `win`, its self-check failures pushed to `failed`. */
export const port = (win: FakeWindow, failed: string[] = []): DomActivation =>
  createDomActivation({
    window: win,
    now: () => win.now,
    onSelfCheckFailed: () => {
      failed.push("failed");
    },
  });
