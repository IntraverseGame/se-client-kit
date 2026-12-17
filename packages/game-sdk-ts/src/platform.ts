// What the client needs of its page, injected so the client touches no global
// but here, and so `/testing` can stand in for the Wrapper and the clock.

/** A `message` event, as much of it as the client reads. */
export type PlatformMessage = {
  readonly source: unknown;
  readonly origin: string;
  readonly data: unknown;
};

/** The console the client writes its warning, error, and debug lines to. */
export type PlatformConsole = {
  readonly warn: (...data: readonly unknown[]) => void;
  readonly error: (...data: readonly unknown[]) => void;
  readonly debug: (...data: readonly unknown[]) => void;
};

export type Platform = {
  /** `location.search`. */
  readonly search: string;
  /** `location.ancestorOrigins`, where the browser has it. */
  readonly ancestorOrigins?: readonly string[];
  /** `window.parent`, compared with each message's `source`. */
  readonly parent: unknown;
  /** Posts to the parent: `window.parent.postMessage(message, targetOrigin)`. */
  readonly post: (message: unknown, targetOrigin: string) => void;
  /** Listens for `message` events; returns the unsubscribe. */
  readonly listen: (listener: (event: PlatformMessage) => void) => () => void;
  readonly setTimeout: (callback: () => void, ms: number) => unknown;
  readonly clearTimeout: (handle: unknown) => void;
  readonly console: PlatformConsole;
  /**
   * Per page: whether the deprecation warning (decision 83), and the missing
   * parent origin's, was printed.
   */
  readonly page: { warned: boolean; unparented: boolean };
};

// The SDK's lib is ES2023 without the DOM: the window's few members it uses.
type BrowserWindow = {
  readonly location: {
    readonly search: string;
    readonly ancestorOrigins?: ArrayLike<string>;
  };
  readonly parent: {
    readonly postMessage: (message: unknown, targetOrigin: string) => void;
  };
  readonly addEventListener: (
    type: "message",
    listener: (event: PlatformMessage) => void,
  ) => void;
  readonly removeEventListener: (
    type: "message",
    listener: (event: PlatformMessage) => void,
  ) => void;
  readonly setTimeout: (callback: () => void, ms: number) => unknown;
  readonly clearTimeout: (handle: unknown) => void;
  readonly console: PlatformConsole;
};

const page = { warned: false, unparented: false };

/** The page the SDK runs in, from `globalThis` (a browser window). */
export const browserPlatform = (): Platform => {
  // A browser window: the SDK runs only in the game's frame.
  const window = globalThis as unknown as BrowserWindow;
  const { ancestorOrigins } = window.location;
  return {
    search: window.location.search,
    ...(ancestorOrigins === undefined
      ? {}
      : { ancestorOrigins: Array.from(ancestorOrigins) }),
    parent: window.parent,
    post: (message, targetOrigin) => {
      window.parent.postMessage(message, targetOrigin);
    },
    listen: listener => {
      window.addEventListener("message", listener);
      return () => {
        window.removeEventListener("message", listener);
      };
    },
    setTimeout: (callback, ms) => window.setTimeout(callback, ms),
    clearTimeout: handle => {
      window.clearTimeout(handle);
    },
    console: window.console,
    page,
  };
};
