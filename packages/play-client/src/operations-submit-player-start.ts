// A player-seeded round's signed start (`submitPlayerStart`, RFC-009, W-82):
// sessionless, so it sends no `Authorization` header and, as every request of
// this client, `credentials: "omit"`.

import type { CallOptions, PlayResult } from "./operations.ts";
import {
  PLAY_ROUTES,
  type SubmitPlayerStartRequest,
  type SubmitPlayerStartResponse,
} from "./play-api.ts";
import type { Transport } from "./transport.ts";

export type SubmitPlayerStartOptions = CallOptions & {
  /** No repeat starts at or after this local time (the start deadline). */
  readonly notAfterMs?: number;
};

/**
 * Sends the round's one signed start (`submitPlayerStart`, W-82): `POST
 * /rounds/{roundId}/start`, no token, no cookie. The body is sent as the caller
 * built it, the same bytes on every repeat. A lost response, a timeout, and a
 * retryable `429` or `503` are repeated (retry class `resend`) with no attempt
 * limit, waiting at least the `Retry-After` the answer names, until
 * `options.signal` aborts or `notAfterMs` is reached: the shell owns the stop.
 * Answers the engine's receipt and the round's public result as given: a
 * receipt's `result` other than accepted is still a `200`, and the caller reads
 * it. A `404` (`NOT_FOUND`), `409` (`CONFLICT`) and the rest reject with a
 * `ProblemError`, sent once. `roundId` is percent-encoded into the path.
 */
export const submitPlayerStart = async (
  transport: Transport,
  roundId: string,
  body: SubmitPlayerStartRequest,
  options: SubmitPlayerStartOptions = {},
): Promise<PlayResult<SubmitPlayerStartResponse>> => {
  const route = PLAY_ROUTES.submitPlayerStart;
  const response = await transport.send({
    method: route.method,
    path: route.path.replace("{roundId}", encodeURIComponent(roundId)),
    body,
    retry: "resend",
    ...(options.notAfterMs === undefined
      ? {}
      : { notAfterMs: options.notAfterMs }),
    ...(options.signal === undefined ? {} : { signal: options.signal }),
  });
  return Object.freeze({
    // shortcut: the answer is the document's type, not validated here; the
    // shell checks the receipt against the engine key (W-83).
    body: response.body as SubmitPlayerStartResponse,
    receivedAtMs: response.receivedAtMs,
    clockOffsetMs: response.clockOffsetMs,
  });
};
