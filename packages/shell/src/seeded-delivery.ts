// Sending the signed start and resending it (W-86, W-89, W-90): the same bytes
// every time, to the sessionless route (`submitPlayerStart`: no `Authorization`,
// no cookie-bearing mode), until the shell holds a verified receipt or the
// commitment's start deadline has passed. `play-client` repeats a lost
// response, a timeout, and a retryable `429` or `503` (waiting at least the
// `Retry-After` the answer names); this loop adds what it does not: an answer
// that is not a signed receipt (an unsigned `404` or `409`, any other problem,
// a `200` whose receipt does not verify) is no receipt, and the start is sent
// again, never sooner than `MIN_RESEND_MS` after the last send. The stop is the
// shell's. It holds no key and no token; the request proves itself.

import {
  type Clock,
  NetworkError,
  ProblemError,
  ProtocolError,
  submitPlayerStart,
  type SubmitPlayerStartRequest,
  type Transport,
} from "@intraverse/se-client-play-client";
import type { Address, Bytes32, Domain } from "@intraverse/se-client-signing";

import { type CheckedReceipt, checkReceipt } from "./seeded-receipt.ts";

/** Never wait less than this between two sends of the start (W-86). */
export const MIN_RESEND_MS = 250;

/** The engine's answer to a start, as far as the shell reads it (W-86). */
export type StartAnswerBody = {
  readonly seedHash?: unknown;
  readonly draw?: unknown;
  readonly payout?: unknown;
};

/** A problem the engine answered the start with, kept as data (W-81's rule). */
export type StartProblem = {
  readonly status: number;
  readonly code: string;
};

export type Delivered =
  | {
      readonly kind: "receipt";
      readonly receipt: CheckedReceipt;
      readonly answer: StartAnswerBody;
    }
  /** The start deadline passed with no verified receipt. */
  | { readonly kind: "deadline" }
  /** `stop` answered `true`: the session ended, or a receipt came another way. */
  | { readonly kind: "stopped" };

export type DeliverOptions = {
  readonly transport: Transport;
  readonly clock: Clock;
  readonly roundId: string;
  /** The signed start's body, built once and sent as it is every time. */
  readonly body: SubmitPlayerStartRequest;
  /** The commitment's start deadline, whole Unix seconds. */
  readonly deadline: number;
  /** What the receipt must be: the engine's, for this round and this start. */
  readonly expected: {
    readonly domain: Domain;
    readonly signer: Address;
    readonly round: Bytes32;
    readonly startHash: Bytes32;
  };
  /** Asked before every send; `true` ends the loop. */
  readonly stop?: () => boolean;
  /** Each problem the engine answered a send with. */
  readonly onProblem?: (problem: StartProblem) => void;
};

const sleep = (clock: Clock, ms: number): Promise<void> =>
  new Promise(resolve => {
    clock.setTimeout(resolve, ms);
  });

const receiptOf = (answer: unknown): unknown =>
  typeof answer === "object" && answer !== null && "receipt" in answer
    ? answer.receipt
    : undefined;

/**
 * Sends the start until a verified receipt or the deadline (W-86). A failure
 * that is not the Play API's (a programming error) is thrown.
 */
export const deliverStart = async (
  options: DeliverOptions,
): Promise<Delivered> => {
  const { clock, deadline } = options;
  const deadlineMs = deadline * 1000;
  for (;;) {
    if (options.stop?.() === true) return Object.freeze({ kind: "stopped" });
    if (clock.now() >= deadlineMs) return Object.freeze({ kind: "deadline" });
    try {
      // oxlint-disable-next-line no-await-in-loop -- one send at a time
      const result = await submitPlayerStart(
        options.transport,
        options.roundId,
        options.body,
        { notAfterMs: deadlineMs },
      );
      const receipt = checkReceipt(receiptOf(result.body), options.expected);
      if (receipt !== undefined) {
        return Object.freeze({
          kind: "receipt",
          receipt,
          answer: result.body as StartAnswerBody,
        });
      }
    } catch (error) {
      if (error instanceof ProblemError) {
        options.onProblem?.(
          Object.freeze({
            status: error.problem.status,
            code: error.problem.code,
          }),
        );
      } else if (
        !(error instanceof NetworkError || error instanceof ProtocolError)
      ) {
        throw error;
      }
    }
    // oxlint-disable-next-line no-await-in-loop -- the wait between two sends
    await sleep(clock, MIN_RESEND_MS);
  }
};
