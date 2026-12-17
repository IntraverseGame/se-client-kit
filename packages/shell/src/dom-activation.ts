// W-106's check then consume over the platform (RFC-013 decision 97): the
// `ActivationPort` the bridge reads, built from the Wrapper's own window. It
// reads `navigator.userActivation.isActive`; it consumes through the silent
// consumers, `PaymentRequest.show()` with a method no browser supports, then
// `navigator.share({})` with invalid data, each only where it exists, catching
// every synchronous throw and rejection, and trusts only the self-check (a
// second read of `isActive`), never an API's presence. It marks a trusted
// press in the Wrapper's own document as the Wrapper's, and consumes that
// activation after the Wrapper's own handling of the press, so a control that
// needs the activation on its `click` (a link, the clipboard, the signing
// window) still has it. A press dragged off the Wrapper onto the game's frame
// never ends in the Wrapper's document: its activation is consumed as the
// pointer leaves with a button down. A mark still standing ends 6 s after the
// Wrapper's last press, when its own activation has expired in every engine.
// The Wrapper installs it only for a session whose redeem answer holds the
// grant.

import type { ActivationPort } from "./controller-hud-types.ts";

/** An event the activation listens for, as the platform gives it. */
export type ActivationEvent = {
  readonly isTrusted: boolean;
  /** A pointer or mouse event's buttons held down (a bit mask). */
  readonly buttons?: number;
  /** A `pointerout` or `mouseout`'s element entered, `null` off the page. */
  readonly relatedTarget?: unknown;
};

/** The parts of the Wrapper's window the activation reads (a `Window`). */
export type ActivationWindow = {
  readonly navigator: {
    readonly userActivation?: { readonly isActive: boolean } | undefined;
    readonly share?: (data: Readonly<Record<string, never>>) => unknown;
  };
  // Mutable, as the platform's `PaymentMethodData[]`: a `Window` fits.
  readonly PaymentRequest?: new (
    methods: { readonly supportedMethods: string }[],
    details: {
      readonly total: {
        readonly label: string;
        readonly amount: { readonly currency: string; readonly value: string };
      };
    },
  ) => { readonly show: () => unknown };
  readonly document: {
    readonly addEventListener: (
      type: string,
      listener: (event: ActivationEvent) => void,
      capture: boolean,
    ) => void;
    readonly removeEventListener: (
      type: string,
      listener: (event: ActivationEvent) => void,
      capture: boolean,
    ) => void;
  };
  readonly setTimeout: (callback: () => void, delayMs: number) => unknown;
};

export type DomActivationOptions = {
  readonly window: ActivationWindow;
  /**
   * The Wrapper's consumption of its own press failed the self-check: it
   * withdraws the grant (W-106, W-104; `ControllerBridge.withdrawGrant`).
   */
  readonly onSelfCheckFailed: () => void;
  /** The session's clock, in milliseconds; `Date.now` without it. */
  readonly now?: () => number;
};

/** The port, and the removal of its listeners. */
export type DomActivation = ActivationPort & { readonly dispose: () => void };

/** The events that mark an activation as the Wrapper's own (W-106). */
export const MARKING_EVENTS: readonly string[] = Object.freeze([
  "keydown",
  "keyup",
  "pointerdown",
  "mousedown",
  "touchend",
]);

/** The events after whose handling the Wrapper consumes its own activation. */
export const CONSUMING_EVENTS: readonly string[] = Object.freeze([
  "click",
  "keydown",
  "keyup",
  "pointerup",
  "pointercancel",
  "touchend",
]);

/**
 * The events of a pointer leaving an element: with a button down, onto the
 * game's frame or off the page, the press will end outside the Wrapper.
 */
export const EXIT_EVENTS: readonly string[] = Object.freeze([
  "pointerout",
  "mouseout",
]);

/**
 * How long a mark stands with no release (W-106): the engines' transient
 * activation lasts 5 s (Chromium and Firefox; WebKit's is shorter), plus a 1 s
 * margin, since at exactly 5 s the Wrapper's own activation may still be live
 * for a few ms and would lend the game one start. After it, a live activation
 * can only be a later press's.
 */
export const MARK_EXPIRY_MS = 6000;

/** The unsupported method identifier the payment consumer names. */
export const UNSUPPORTED_PAYMENT_METHOD = "basic-card";

const ignore = (result: unknown): void => {
  if (result instanceof Promise) result.catch(() => {});
};

export const createDomActivation = (
  options: DomActivationOptions,
): DomActivation => {
  const { window: win } = options;
  const now = options.now ?? ((): number => Date.now());
  let mark = false;
  let markedAt = 0;

  const isActive = (): boolean =>
    win.navigator.userActivation?.isActive === true;

  const pay = (): void => {
    const Request = win.PaymentRequest;
    if (typeof Request !== "function") return;
    try {
      const request = new Request(
        [{ supportedMethods: UNSUPPORTED_PAYMENT_METHOD }],
        { total: { label: "x", amount: { currency: "EUR", value: "0" } } },
      );
      ignore(request.show());
    } catch {
      // A SecurityError where `payment` is not allowed, or any other throw.
    }
  };

  const share = (): void => {
    const { navigator } = win;
    if (typeof navigator.share !== "function") return;
    try {
      ignore(navigator.share({}));
    } catch {
      // A synchronous throw consumes nothing; the self-check says so.
    }
  };

  const consume = (): boolean => {
    for (const consumer of [pay, share]) {
      if (!isActive()) return true;
      consumer();
    }
    return !isActive();
  };

  const onMark = (event: ActivationEvent): void => {
    if (!event.isTrusted) return;
    mark = true;
    markedAt = now();
  };

  // The mark ends with the press: once its activation is consumed, or at once
  // when it gave none (a key such as Escape, or Shift in some engines), so a
  // later press in the game's frame is never taken for the Wrapper's.
  const settle = (): void => {
    if (!isActive() || consume()) mark = false;
    else options.onSelfCheckFailed();
  };

  const onRelease = (): void => {
    // After every handler of this press has run, wherever it stopped.
    win.setTimeout(settle, 0);
  };

  const onExit = (event: ActivationEvent): void => {
    // A press held as the pointer enters the game's frame, or leaves the
    // page: its release never reaches the Wrapper, nor does its `click`.
    const into = event.relatedTarget;
    const frame =
      typeof into === "object" &&
      (into === null || (into as { tagName?: unknown }).tagName === "IFRAME");
    if (mark && event.isTrusted && (event.buttons ?? 0) !== 0 && frame) {
      settle();
    }
  };

  for (const type of MARKING_EVENTS) {
    win.document.addEventListener(type, onMark, true);
  }
  for (const type of CONSUMING_EVENTS) {
    win.document.addEventListener(type, onRelease, true);
  }
  for (const type of EXIT_EVENTS) {
    win.document.addEventListener(type, onExit, true);
  }

  return Object.freeze({
    available: (): boolean =>
      win.navigator.userActivation !== undefined &&
      (typeof win.PaymentRequest === "function" ||
        typeof win.navigator.share === "function"),
    isActive,
    marked: (): boolean => {
      // The mark clears once the activation is gone, or once it is too old
      // to be the Wrapper's (W-106).
      if (mark && (!isActive() || now() - markedAt >= MARK_EXPIRY_MS)) {
        mark = false;
      }
      return mark;
    },
    consume,
    dispose: (): void => {
      for (const type of MARKING_EVENTS) {
        win.document.removeEventListener(type, onMark, true);
      }
      for (const type of CONSUMING_EVENTS) {
        win.document.removeEventListener(type, onRelease, true);
      }
      for (const type of EXIT_EVENTS) {
        win.document.removeEventListener(type, onExit, true);
      }
    },
  });
};
