// Resending the starts a tab's evidence store keeps (W-89, W-90): a book start
// with no receipt is sent again with its stored bytes, to the sessionless
// route, until a verified receipt or its commitment's start deadline, so the
// round completes with no session. A config start is not resent: the round
// cannot be played without the action key, which a reload lost, and the engine
// ends it by its rules. Nothing is signed and no round is started; the request
// holds no token.

import {
  type Clock,
  createTransport,
  type FetchLike,
  type Transport,
} from "@intraverse/se-client-play-client";
import {
  playerSeedStartDigest,
  verifyRoundCommitment,
} from "@intraverse/se-client-signing";

import { commitmentPin } from "./commitment-pin.ts";
import type { EvidenceStore } from "./evidence-store.ts";
import { deliverStart } from "./seeded-delivery.ts";
import type { SessionConfig } from "./session-config.ts";

export type KeptStartsOptions = {
  readonly store: EvidenceStore;
  readonly transport: Transport;
  /** The pinned configuration: the engine's key and the draw registry domain. */
  readonly config: SessionConfig;
  readonly clock: Clock;
  /** Asked before every send; `true` ends the resend (the page is leaving). */
  readonly stop?: () => boolean;
};

/**
 * Resends every kept book start (by its stored kind) that has no receipt, all
 * at once, and resolves when each holds a verified receipt, passed its start
 * deadline, or `stop` said so. A record that is not a book start the pinned
 * engine key committed to is left alone.
 */
export const resendKeptStarts = async (
  options: KeptStartsOptions,
): Promise<void> => {
  const { store, config } = options;
  // A kept commitment is the real engine's or the demo's (F15): the first pin
  // it verifies under is the one its receipt is checked against.
  const pins = (["real", "demo"] as const).flatMap(
    mode => commitmentPin(config, "book", mode) ?? [],
  );
  if (pins.length === 0) return;
  const sends = store.list().map(async id => {
    const record = store.get(id);
    const commitment = record?.commitment;
    const start = record?.start;
    if (
      record?.roundId === undefined ||
      record.kind !== "book" ||
      commitment === undefined ||
      start === undefined ||
      record.receipt !== undefined
    ) {
      return;
    }
    try {
      // A book commitment is signed under the draw registry's domain.
      const pin = pins.find(p =>
        verifyRoundCommitment(
          p.domain,
          commitment.message,
          commitment.signature,
          p.signer,
        ),
      );
      if (pin === undefined) return;
      const { domain } = pin;
      const delivered = await deliverStart({
        transport: options.transport,
        clock: options.clock,
        roundId: record.roundId,
        body: {
          commitment: start.message.commitment,
          fresh: start.message.fresh,
          typed: start.message.typed,
          signature: start.signature,
        },
        deadline: Number(commitment.message.startDeadline),
        expected: {
          domain,
          signer: pin.signer,
          round: commitment.message.round,
          startHash: playerSeedStartDigest(domain, start.message),
        },
        ...(options.stop === undefined ? {} : { stop: options.stop }),
      });
      if (delivered.kind === "receipt") {
        store.update(id, {
          receipt: {
            message: delivered.receipt.message,
            signature: delivered.receipt.signature,
          },
        });
      }
    } catch {
      // A record that is not what it should be, or a failure that is not the
      // Play API's: this start is left as it is.
    }
  });
  await Promise.all(sends);
};

export type KeptStartsAtOptions = Omit<KeptStartsOptions, "transport"> & {
  readonly playApiBaseUrl: string;
  readonly fetch: FetchLike;
  readonly requestTimeoutMs?: number;
};

/**
 * `resendKeptStarts` over a transport the shell makes (the Wrapper has no
 * play-client).
 */
export const resendKeptStartsAt = (
  options: KeptStartsAtOptions,
): Promise<void> => {
  const { playApiBaseUrl, fetch, requestTimeoutMs, ...rest } = options;
  return resendKeptStarts({
    ...rest,
    transport: createTransport({
      baseUrl: playApiBaseUrl,
      fetch,
      clock: options.clock,
      ...(requestTimeoutMs === undefined
        ? {}
        : { timeoutMs: requestTimeoutMs }),
    }),
  });
};
