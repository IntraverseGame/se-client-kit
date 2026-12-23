// The browser entry of the Wrapper: it takes the launch code out of the URL
// before anything else (W-1: before any request or log line), then wires the
// platform (DOM, `fetch`, timers, the online state, the clipboard, the
// console, Web Locks, the random sources, the page's framing and its parent,
// and the height observer) into `boot`. The launch code stays
// sealed: nothing here can read it, and only the shell's session redeems it.

import {
  type Clock,
  createEvidenceStore,
  createLogger,
  discardLaunchCode,
  type LogRecord,
  openPlaySession,
  resendKeptStartsAt,
  takeLaunchCode,
} from "@intraverse/se-client-shell";

import { visibilityReturns } from "./balance-refresh.ts";
import { boot } from "./boot.ts";
import { embeddingOf } from "./embedding.ts";
import { evidenceStorageOf } from "./evidence-storage.ts";
import {
  followBarLayout,
  observeHeight,
  stageMinimumOf,
} from "./height-observer.ts";
import { watchHiddenBelow } from "./hidden-below.ts";
import { ENVIRONMENT_CONFIG_PATH } from "./load-environment-config.ts";
import { createStageLayout, type StageLayout } from "./stage-layout.ts";
import { platformTimers } from "./timers.ts";

const launchCode = takeLaunchCode(globalThis.location, globalThis.history);

// The tab's evidence (W-85): in `sessionStorage`, or in memory when blocked.
// The same store serves the session, the verify links, the session-ended page,
// and a new launch.
const evidence = createEvidenceStore(
  evidenceStorageOf(() => globalThis.sessionStorage),
);

// The console shows `warn` and above, as redacted records (W-4, Observability).
const sink = (record: LogRecord): void => {
  if (record.level === "error") {
    console.error(record);
  } else {
    console.warn(record);
  }
};

/** The session's clock: wall time, since token deadlines are RFC 3339 (W-5). */
const wallClock: Clock = Object.freeze({
  now: (): number => Date.now(),
  setTimeout: (callback: () => void, delayMs: number): unknown =>
    globalThis.setTimeout(callback, delayMs),
  clearTimeout: (handle: unknown): void => {
    if (typeof handle === "number") globalThis.clearTimeout(handle);
  },
});

/** The stage's minimum `S` of an element, from its computed style. */
const minHeightOf = (element: Element): number =>
  stageMinimumOf(globalThis.getComputedStyle(element).minHeight);

const host = document.querySelector<HTMLElement>("#app");
if (host !== null) {
  // Where the bar sits and the band it covers (RFC-005), once the UI exists.
  let layout: StageLayout | undefined;
  const stageLayout = (): StageLayout => {
    layout ??= createStageLayout({
      doc: document,
      createObserver: onResize => new ResizeObserver(onResize),
      onViewportResize: onResize => {
        globalThis.addEventListener("resize", onResize);
      },
      floatable: bar =>
        globalThis
          .getComputedStyle(bar)
          .getPropertyValue("--se-floatable")
          .trim() === "1",
      beside: bar =>
        globalThis
          .getComputedStyle(bar)
          .getPropertyValue("--se-beside")
          .trim() === "1",
      gapOf: bar => {
        const gap = Number(
          globalThis.getComputedStyle(bar).getPropertyValue("--se-float-gap"),
        );
        // The gap is in rem; the root font size turns it into CSS pixels.
        const root = Number(
          globalThis
            .getComputedStyle(document.documentElement)
            .fontSize.replace(/px$/u, ""),
        );
        return Number.isFinite(gap) && Number.isFinite(root) ? gap * root : 0;
      },
      minHeightOf,
    });
    return layout;
  };
  void boot({
    doc: document,
    host,
    timers: platformTimers(globalThis),
    fetch: (url, init) => globalThis.fetch(url, init),
    configUrl: new URL(ENVIRONMENT_CONFIG_PATH, document.baseURI).href,
    logger: createLogger(sink),
    connectivity: {
      onLine: (): boolean => navigator.onLine,
      subscribe: (onChange: () => void): (() => void) => {
        globalThis.addEventListener("online", onChange);
        globalThis.addEventListener("offline", onChange);
        return (): void => {
          globalThis.removeEventListener("online", onChange);
          globalThis.removeEventListener("offline", onChange);
        };
      },
    },
    // A tab visible again: one balance read (RFC-001 Q16).
    returns: visibilityReturns(document),
    // The page left: the session's close (W-103).
    page: {
      addEventListener: (type, listener) => {
        globalThis.addEventListener(type, listener);
      },
    },
    copyText: (text: string): Promise<void> =>
      navigator.clipboard.writeText(text),
    embedding: embeddingOf(globalThis.window),
    // The operator page, when framed: only `welcome` and `resize` go to it,
    // to the origin its handshake or `location.ancestorOrigins` fixed (W-49b,
    // ADR-011).
    parent: globalThis.window.parent,
    observeHeight: onHeight => {
      observeHeight(
        {
          doc: document,
          createObserver: onResize => new ResizeObserver(onResize),
          requestFrame: callback => {
            globalThis.requestAnimationFrame(callback);
          },
          minHeightOf,
          minimum: () => stageLayout().minimum(),
        },
        onHeight,
      );
    },
    stageLayout,
    window: {
      addEventListener: (type, listener) => {
        globalThis.addEventListener(type, listener);
      },
      removeEventListener: (type, listener) => {
        globalThis.removeEventListener(type, listener);
      },
      origin: globalThis.location.origin,
    },
    // A refused configuration, framing, or handshake redeems nothing (W-1,
    // W-49a, W-49c).
    discardLaunchCode: () => {
      discardLaunchCode(launchCode);
    },
    evidence,
    // A launch carries a launch code; a reload does not (W-89, W-90).
    newLaunch: launchCode !== undefined,
    now: wallClock.now,
    resendKept: config =>
      resendKeptStartsAt({
        playApiBaseUrl: config.playApiBaseUrl,
        fetch: (url, init) => globalThis.fetch(url, init as RequestInit),
        clock: wallClock,
        config: config.session,
        store: evidence,
      }),
    openSession: config =>
      openPlaySession({
        launchCode,
        playApiBaseUrl: config.playApiBaseUrl,
        // The signal is the platform `AbortController`'s (play-client creates
        // it), so it is an `AbortSignal`; the kit types it structurally.
        fetch: (url, init) => globalThis.fetch(url, init as RequestInit),
        clock: wallClock,
        config: config.session,
        locks: navigator.locks,
        randomUuid: (): string => crypto.randomUUID(),
        // The session checks D, the redeem answer's `gameOrigin` and nothing
        // else, against these, fixed here (W-37).
        gameOrigins: config.gameOrigins,
        ownOrigin: globalThis.location.origin,
        // The wallet delegation (W-62, W-63), as the validator accepted them:
        // without a signing page nothing is offered.
        ...(config.signingPageOrigin === undefined
          ? {}
          : { signingPageOrigin: config.signingPageOrigin }),
        acceptPendingNotices: config.acceptPendingNotices === true,
        evidence,
      }),
    // The signing window (W-66): the platform `window.open`, called in the
    // consent dialog's click, and the menu's pointer and hover checks (W-64).
    delegation: {
      open: globalThis.window.open.bind(globalThis.window),
      matches: (query: string): boolean => globalThis.matchMedia(query).matches,
    },
  });
  // The UI is rendered: the bar floats or docks (RFC-005), it is sticky only
  // while it takes at most half the viewport, the alert line is reachable
  // while it overflows (W-57), and the vertical controller's toasts stay in the
  // operator's window (W-104).
  watchHiddenBelow(document);
  stageLayout();
  followBarLayout({
    doc: document,
    createObserver: onResize => new ResizeObserver(onResize),
    onViewportResize: onResize => {
      globalThis.addEventListener("resize", onResize);
    },
  });
}
