// W-106's check then consume over the platform (RFC-013 decision 97): the
// `ActivationPort` the bridge reads, built from the Wrapper's own window. It
// reads `navigator.userActivation.isActive`; it consumes through the silent
// consumers, `PaymentRequest.show()` with a method no browser supports, then
// `navigator.share({})` with invalid data, each only where it exists, catching
// every synchronous throw and rejection, and trusts only the self-check (a
// second read of `isActive`), never an API's presence. It offers the grant only
// where a consumer exists that the document's permissions policy allows. It
// marks a trusted press in the Wrapper's own document as the Wrapper's, and
// consumes that activation after the Wrapper's own handling of the press, so a
// control that needs the activation on its `click` (a link, the clipboard, the
// signing window) still has it: a touch's release waits for its `click`, at
// most `TOUCH_CLICK_WAIT_MS`. A press dragged off the Wrapper onto the game's frame
// never ends in the Wrapper's document: its activation is consumed as the
// pointer leaves with a button down. A mark still standing ends 6 s after the
// Wrapper's last press, when its own activation has expired in every engine.
// The Wrapper installs it only for a session whose redeem answer holds the
// grant.

import type { ActivationPort } from "./controller-hud-types.ts";
import { freeze } from "./freeze.ts";

/** An event the activation listens for, as the platform gives it. */
export type ActivationEvent = {
  readonly type: string;
  readonly isTrusted: boolean;
  /** A pointer event's input: `"mouse"`, `"pen"`, or `"touch"`. */
  readonly pointerType?: string;
  /** A pointer or mouse event's buttons held down (a bit mask). */
  readonly buttons?: number;
  /** A `pointerout` or `mouseout`'s element entered, `null` off the page. */
  readonly relatedTarget?: unknown;
};

/** A document's permissions policy (`permissionsPolicy`, `featurePolicy`). */
type FeaturePolicy = { readonly allowsFeature: (feature: string) => boolean };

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
    readonly permissionsPolicy?: FeaturePolicy;
    readonly featurePolicy?: FeaturePolicy;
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
  readonly setTimeout: (callback: () => void, delayMs: number) => number;
  readonly clearTimeout: (handle: number | undefined) => void;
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

/** The events that mark an activation as the Wrapper's own (W-106). */
export const MARKING_EVENTS: readonly string[] = freeze([
  "keydown",
  "keyup",
  "pointerdown",
  "mousedown",
  "touchend",
]);

/** The events after whose handling the Wrapper consumes its own activation. */
export const CONSUMING_EVENTS: readonly string[] = freeze([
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
export const EXIT_EVENTS: readonly string[] = freeze([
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

/**
 * How long a touch's release waits for its `click` before the consumption (S8):
 * a tap's `click` follows its `touchend` within a few hundred ms.
 */
export const TOUCH_CLICK_WAIT_MS = 1000;

/** The unsupported method identifier the payment consumer names. */
export const UNSUPPORTED_PAYMENT_METHOD = "basic-card";

const ignore = (result: unknown): void => {
  if (result instanceof Promise) result.catch(() => {});
};

export const createDomActivation = (
  options: DomActivationOptions,
): ActivationPort => {
  const { window: win } = options;
  const now = options.now ?? ((): number => Date.now());
  let mark = false;
  let markedAt = 0;
  let presses = 0;
  let disposed = false;
  // The last press's `settle`, due after its release; `dispose` clears it.
  let settling: number | undefined;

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
      // Engine behaviour (WebKit), not the Web Share spec: the call consumes
      // the activation before its TypeError; T-95 (nightly, e2e-webkit-macos)
      // checks it.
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
    // Pointer presses only: a key press can come from stolen focus.
    if (event.type === "pointerdown") presses += 1;
  };

  // The mark ends with the press: once its activation is consumed, or at once
  // when it gave none (a key such as Escape, or Shift in some engines), so a
  // later press in the game's frame is never taken for the Wrapper's.
  const settle = (): void => {
    if (!isActive() || consume()) mark = false;
    else options.onSelfCheckFailed();
  };

  const onRelease = (event: ActivationEvent): void => {
    win.clearTimeout(settling);
    const touch =
      event.type === "touchend" ||
      (event.type === "pointerup" && event.pointerType === "touch");
    // A tap's `click` comes after its release: the mark holds the game off
    // until then, or until the wait ends for a tap that has none.
    if (touch) settling = win.setTimeout(settle, TOUCH_CLICK_WAIT_MS);
    // After every handler of this press has run, wherever it stopped.
    else settling = win.setTimeout(settle, 0);
  };

  const policy = win.document.permissionsPolicy ?? win.document.featurePolicy;
  const allows = (feature: string): boolean =>
    policy === undefined || policy.allowsFeature(feature);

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

  // Called on the document, which a real one needs as `this`.
  const listen = (method: "addEventListener" | "removeEventListener"): void => {
    for (const [types, listener] of [
      [MARKING_EVENTS, onMark],
      [CONSUMING_EVENTS, onRelease],
      [EXIT_EVENTS, onExit],
    ] as const) {
      for (const type of types) win.document[method](type, listener, true);
    }
  };
  listen("addEventListener");

  return freeze({
    available: (): boolean =>
      !disposed &&
      win.navigator.userActivation !== undefined &&
      ((typeof win.PaymentRequest === "function" && allows("payment")) ||
        (typeof win.navigator.share === "function" && allows("web-share"))),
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
    presses: (): number => presses,
    dispose: (): void => {
      disposed = true;
      mark = false;
      win.clearTimeout(settling);
      listen("removeEventListener");
    },
  });
};
