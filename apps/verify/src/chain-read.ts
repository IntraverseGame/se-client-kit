// The one JSON-RPC call the page makes: the contract record's `eth_call` (V-39,
// V-40), to the configured public endpoint. Read-only, nothing sent but the
// call, no credential, no storage. Fetch and the clock are injected.

import { readCappedJson } from "./rpc-body.ts";

/** The platform's timers, injected so a test owns the clock. */
export type ChainReadClock = {
  readonly setTimeout: (callback: () => void, ms: number) => unknown;
  readonly clearTimeout: (handle: unknown) => void;
};

export type ChainReadDeps = {
  readonly fetch: typeof fetch;
  readonly clock: ChainReadClock;
  /** The wall clock in milliseconds, for the contract record's 25 hours (V-39). */
  readonly now?: () => number;
};

/** W-43's request timeout, per call. */
export const RPC_TIMEOUT_MS = 15_000;

type Json = unknown;

const isRecord = (value: Json): value is Readonly<Record<string, Json>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The error of a read the caller aborted: neither an answer nor a failure. */
const abortError = (): DOMException =>
  new DOMException("The chain read was aborted.", "AbortError");

/** Throws the `AbortError` when the caller's `signal` has aborted. */
export const throwIfAborted = (signal: AbortSignal | undefined): void => {
  if (signal?.aborted === true) throw abortError();
};

/**
 * One JSON-RPC call, (no credentials, no cache, no referrer, no redirect);
 * `undefined` for any failure, a status other than 200, a redirect, or a body
 * past the cap included: it is no answer. The caller's `signal` is different:
 * when it aborts, the request ends and the call throws an `AbortError`, never
 * `undefined`, so an abort is not mistaken for a silent endpoint. The per-call
 * timeout stays "no answer".
 */
export const call = async (
  deps: ChainReadDeps,
  url: string,
  method: string,
  params: readonly Json[],
  signal?: AbortSignal,
): Promise<Json> => {
  throwIfAborted(signal);
  const { fetch: doFetch, clock } = deps;
  // The timer and the caller's signal both end the request through this one.
  const controller = new AbortController();
  const onAbort = (): void => {
    controller.abort();
  };
  signal?.addEventListener("abort", onAbort, { once: true });
  const handle = clock.setTimeout(() => {
    controller.abort();
  }, RPC_TIMEOUT_MS);
  let result: Json;
  try {
    const response = await doFetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: controller.signal,
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      redirect: "error",
    });
    // Only an HTTP 200 is an answer, and its body is read up to a cap.
    const body: Json =
      response.status === 200 ? await readCappedJson(response) : undefined;
    result =
      isRecord(body) && body["error"] === undefined
        ? body["result"]
        : undefined;
  } catch {
    result = undefined;
  } finally {
    clock.clearTimeout(handle);
    signal?.removeEventListener("abort", onAbort);
  }
  throwIfAborted(signal);
  return result;
};
