// The game's frame as the game sees it: the window it posts to, the parts of a
// `message` event it reads, and how it subscribes to them. Injected, so the
// game touches no global (game.ts re-exports these types).

/** A window the game can post to (`window.parent`): only `postMessage`. */
export type MessageTarget = {
  readonly postMessage: (message: unknown, targetOrigin: string) => void;
};

/** The parts of a `MessageEvent` the game reads. */
export type IncomingMessage = {
  readonly source: unknown;
  readonly origin: string;
  readonly data: unknown;
};

/** Subscribes to the page's `message` events and returns the unsubscribe. */
export type ListenForMessages = (
  handler: (event: IncomingMessage) => void,
) => () => void;
