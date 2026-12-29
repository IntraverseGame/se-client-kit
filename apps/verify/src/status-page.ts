// The verifier status page's controller (V-42 to V-45): reads the
// configuration, then the status about every 30 s while the page is visible,
// one request at a time. It owns no DOM; every effect is injected.

import type { ChainReadClock } from "./chain-read.ts";
import { loadEnvironmentConfig } from "./load-config.ts";
import { createStatusApi, type StatusApi } from "./status-api.ts";
import { isOutdated, type VerifierStatus } from "./status-body.ts";

export const STATUS_POLL_MS = 30_000;
/** How often the shown age moves. */
export const STATUS_AGE_TICK_MS = 5_000;
/** An answer older than this is no longer shown as the status. */
export const STATUS_CURRENT_MS = 60_000;

export type StatusState =
  | { readonly kind: "reading" }
  | { readonly kind: "config-error"; readonly retryable: boolean }
  | { readonly kind: "unavailable" }
  | {
      readonly kind: "answered";
      readonly status: VerifierStatus;
      readonly verifyBaseUrl: string;
      /** The last full check is older than an `ok` allows (V-43). */
      readonly outdated: boolean;
    };

export type StatusView = {
  /** `focus`: the state follows the reader's own action (V-14). */
  readonly show: (state: StatusState, focus: boolean) => void;
  /** The last answer's age; `undefined` before any answer. */
  readonly age: (ms: number | undefined) => void;
};

export type StatusPageDeps = {
  readonly fetch: typeof fetch;
  readonly clock: ChainReadClock;
  readonly now: () => number;
  readonly origin: string;
  readonly configUrl: string;
  readonly isVisible: () => boolean;
  readonly onConfigured?: (verifyBaseUrl: string) => void;
};

export type StatusPage = {
  readonly start: () => Promise<void>;
  readonly retry: () => Promise<void>;
  readonly visibilityChanged: () => void;
};

type Source = { readonly api: StatusApi; readonly verifyBaseUrl: string };

export const createStatusPage = (
  deps: StatusPageDeps,
  view: StatusView,
): StatusPage => {
  let source: Source | undefined;
  let state: StatusState = { kind: "reading" };
  let answeredAt: number | undefined;
  let requestedAt: number | undefined;
  let reading = false;
  let focusNext = false;
  let timer: unknown;

  // A wall clock set back makes an age unknown: the answer is then not current.
  const since = (at: number | undefined): number => {
    const elapsed = at === undefined ? -1 : deps.now() - at;
    return elapsed < 0 ? Number.POSITIVE_INFINITY : elapsed;
  };

  const show = (next: StatusState, focus = false): void => {
    state = next;
    view.show(next, focus);
    const age = since(answeredAt);
    view.age(Number.isFinite(age) ? age : undefined);
  };

  const read = async ({ api, verifyBaseUrl }: Source): Promise<void> => {
    if (reading) return;
    reading = true;
    requestedAt = deps.now();
    const result = await api.readStatus();
    reading = false;
    if (result.kind === "answered") {
      // The send, not the arrival: a machine can sleep with a read in flight.
      answeredAt = requestedAt;
      if (since(answeredAt) >= STATUS_CURRENT_MS) {
        show({ kind: "reading" });
        if (deps.isVisible()) await read({ api, verifyBaseUrl });
        return;
      }
    }
    const focus = focusNext;
    focusNext = false;
    show(
      result.kind === "answered"
        ? {
            ...result,
            verifyBaseUrl,
            outdated: isOutdated(result.status, deps.now()),
          }
        : result,
      focus,
    );
  };

  const tick = (): void => {
    deps.clock.clearTimeout(timer);
    if (source === undefined || !deps.isVisible()) return;
    const expired =
      state.kind === "answered" && since(answeredAt) >= STATUS_CURRENT_MS;
    show(expired ? { kind: "reading" } : state);
    if (since(requestedAt) >= STATUS_POLL_MS) void read(source);
    timer = deps.clock.setTimeout(tick, STATUS_AGE_TICK_MS);
  };

  const start = async (focus: boolean): Promise<void> => {
    show({ kind: "reading" }, focus);
    const loaded = await loadEnvironmentConfig({
      fetch: deps.fetch,
      clock: deps.clock,
      url: deps.configUrl,
      ownOrigin: deps.origin,
    });
    if (loaded.kind !== "ok") {
      show(
        { kind: "config-error", retryable: loaded.kind !== "invalid" },
        focus,
      );
      return;
    }
    const { verifyApiBaseUrl, verifyBaseUrl } = loaded.config;
    source = {
      api: createStatusApi({
        fetch: deps.fetch,
        clock: deps.clock,
        baseUrl: verifyApiBaseUrl,
      }),
      verifyBaseUrl,
    };
    focusNext = focus;
    deps.onConfigured?.(verifyBaseUrl);
    tick();
  };

  return {
    start: () => start(false),
    retry: async () => {
      if (source === undefined) {
        await start(true);
        return;
      }
      focusNext = true;
      show({ kind: "reading" }, true);
      await read(source);
    },
    visibilityChanged: tick,
  };
};
