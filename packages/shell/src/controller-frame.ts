// The game frame as the bridge sees it (W-37, W-38): the frame's window, which
// only takes `postMessage`, and the page's `message` events, injected so the
// bridge touches no global.

/** The game frame's window (`iframe.contentWindow`): only `postMessage`. */
export type GameFrame = {
  readonly postMessage: (message: unknown, targetOrigin: string) => void;
};

/** The parts of a `MessageEvent` the bridge reads. */
export type GameMessageEvent = {
  readonly source: unknown;
  readonly origin: string;
  readonly data: unknown;
};

/**
 * Subscribes to the page's `message` events (the platform's
 * `window.addEventListener("message", ...)`) and returns the unsubscribe.
 */
export type ListenForMessages = (
  handler: (event: GameMessageEvent) => void,
) => () => void;
