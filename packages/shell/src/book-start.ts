// A book round's signed start (W-75 to W-81): on the first Snapshot of the
// round that carries `start`, past W-53 and W-52's Snapshot checks, the
// checks of start-checks.ts, then the client seed (W-77), the slot (W-78),
// and, only while the clock is before the signed deadline, the one
// `PlayerStart` the session's key signs for the round (W-79). The signed
// request goes to `rounds:submitStart`; a lost answer or a 503 gets the
// identical bytes once more, the transport's own repeats aside, and nothing is
// ever signed again for the round (W-80). A refusal is kept as the backend
// gave it, never retried, and so is a late start's void (`PREPARATION_TIMEOUT`
// with the detail `START_TIMEOUT`) once W-80's resend has run out; a failure
// of the call is not a void: the round's state is read (`getSnapshot`,
// W-81). Each `startReceipt` is verified against the start the shell sent
// before it is kept.
//
// Everything here lives in memory with the round (RFC-008 question 2, decided
// 2026-12-02): a reload loses it, and the new session, which holds no record
// of the round, signs no start for it. It logs nothing; what it keeps holds no
// key and no token.

import {
  type Authorization,
  getSnapshot,
  type PlayResult,
  ProblemError,
  submitStart,
  type SubmitStartRequest,
  type Transport,
} from "@intraverse/se-client-play-client";
import {
  type Domain,
  type PlayerStart,
  sameHex,
  type SignedPlayerStart,
  verifyStartReceived,
} from "@intraverse/se-client-signing";

import { boundedProblem } from "./bounded-validation.ts";
import {
  isCallError,
  isUnknownOutcome,
  type RoundSnapshot,
  snapshotOf,
} from "./round-request.ts";
import type { SigningSession } from "./signing-session.ts";
import {
  type CheckedStart,
  checkStart,
  type StartCheckInput,
  type StartFailure,
  type StartReceipt,
  type StartRefusal,
  type VerifiedIssuance,
} from "./start-checks.ts";
import { type ClientSeed, fallbackSlot } from "./start-inputs.ts";
import type { SignedStartParts } from "./start-parts.ts";

export type BookStartOptions = Omit<
  StartCheckInput,
  "sessionId" | "modeCost"
> & {
  readonly parts: SignedStartParts;
  readonly session: SigningSession;
  readonly transport: Transport;
  readonly authorization: Authorization;
  /** Reads an answer's Snapshot into the round (the book round's `observe`). */
  readonly observe: (snapshot: RoundSnapshot) => Promise<void>;
};

/** The round's signed-start evidence (W-27, W-52): nothing in it is secret. */
export type BookStartEvidence = {
  readonly issuance?: VerifiedIssuance;
  readonly clientSeed?: ClientSeed;
  /** The signed `PlayerStart`, its `startHash`, and the key's signature. */
  readonly start?: PlayerStart;
  readonly signed?: SignedPlayerStart;
  /** Whether the slot read ran with a quorum of 1 (W-26a's degraded mode). */
  readonly degraded?: boolean;
  readonly receipt?: StartReceipt;
  readonly refusal?: StartRefusal;
  readonly failure?: StartFailure;
};

export type BookStart = {
  /** Reads a Snapshot of the round, read in; `changed` when W-52 failed. */
  readonly see: (snapshot: RoundSnapshot, changed: boolean) => Promise<void>;
  readonly failure: () => StartFailure | undefined;
  readonly lastError: () => Error | undefined;
  readonly evidence: () => BookStartEvidence;
};

const hexBody = (
  start: PlayerStart,
  signature: string,
  roundId: string,
): SubmitStartRequest =>
  Object.freeze({
    roundId,
    playerStart: Object.freeze({
      ...start,
      stake: start.stake.toString(),
      slot: start.slot.toString(),
    }),
    signature,
  });

/**
 * Whether a problem answering the start is kept as its refusal (W-81): one that
 * is not retryable, and the void of a start that arrived too late
 * (`PREPARATION_TIMEOUT` with the detail `START_TIMEOUT`), which the backend
 * marks retryable as every preparation void.
 */
const keepsRefusal = (problem: {
  readonly code: string;
  readonly retryable: boolean;
  readonly detail?: string;
}): boolean =>
  !problem.retryable ||
  (problem.code === "PREPARATION_TIMEOUT" &&
    problem.detail === "START_TIMEOUT");

export const createBookStart = (options: BookStartOptions): BookStart => {
  const { parts, config } = options;
  // `waiting` until the first Snapshot with `start`; then never again.
  let phase: "waiting" | "done" = "waiting";
  let evidence: BookStartEvidence = Object.freeze({});
  let lastError: Error | undefined;
  // The draw registry domain the start was signed under (W-75).
  let domain: Domain | undefined;
  const keep = (more: BookStartEvidence): void => {
    evidence = Object.freeze({ ...evidence, ...more });
  };

  const keepReceipt = (
    receipt:
      | { readonly startHash: string; readonly signature: string }
      | undefined,
  ): void => {
    const { signed, start } = evidence;
    if (receipt === undefined || signed === undefined || start === undefined) {
      return;
    }
    // The digest of the start this shell sent, never the receipt's own claim.
    if (!sameHex(receipt.startHash, signed.startHash) || domain === undefined) {
      return;
    }
    let valid = false;
    try {
      valid = verifyStartReceived(
        domain,
        { round: start.round, startHash: signed.startHash },
        receipt.signature,
        config.runtimeSigner,
      );
    } catch {
      valid = false;
    }
    if (valid) {
      keep({
        receipt: Object.freeze({
          startHash: signed.startHash,
          signature: receipt.signature,
        }),
      });
    }
  };

  // A failed call is not a void: the round's state is the backend's (W-81).
  const readRound = async (): Promise<void> => {
    try {
      const result = await getSnapshot(options.transport, {
        authorization: options.authorization,
      });
      const snapshot = snapshotOf(result.body);
      if (snapshot.status !== "idle") await options.observe(snapshot);
    } catch (error) {
      if (!isCallError(error)) throw error;
    }
  };

  const submit = async (body: SubmitStartRequest): Promise<void> => {
    const send = (): Promise<PlayResult<unknown>> =>
      submitStart(options.transport, body, {
        authorization: options.authorization,
      });
    try {
      // The identical bytes once more after a lost answer or a 503 (W-80).
      const result = await send().catch((error: unknown) => {
        if (!isUnknownOutcome(error)) throw error;
        options.session.address();
        return send();
      });
      const snapshot = snapshotOf(result.body);
      if (snapshot.status !== "idle") await options.observe(snapshot);
      return;
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      lastError = error;
      if (error instanceof ProblemError) {
        const problem = boundedProblem(error.body);
        keepReceipt(problem?.startReceipt);
        if (problem !== undefined && keepsRefusal(problem)) {
          keep({
            refusal: Object.freeze({
              code: problem.code,
              ...(problem.detail === undefined
                ? {}
                : { detail: problem.detail }),
            }),
          });
        }
      }
      if (!isCallError(error)) return;
    }
    await readRound();
  };

  const sign = async (
    checked: CheckedStart,
    snapshot: RoundSnapshot,
  ): Promise<void> => {
    keep({ issuance: checked.issuance });
    ({ domain } = checked);
    const clientSeed = parts.seeds.next();
    keep({ clientSeed });
    const kit = await parts.slots?.take();
    const fallback =
      snapshot.start === undefined
        ? undefined
        : fallbackSlot(snapshot.start.fallback);
    const slot = kit ?? fallback;
    if (slot === undefined) return keep({ failure: "no-slot" });
    if (BigInt(parts.clock.now()) >= checked.deadline * 1000n) {
      return keep({ failure: "deadline" });
    }
    const start: PlayerStart = Object.freeze({
      round: checked.round,
      session: checked.session,
      currency: checked.currency,
      stake: checked.stake,
      secretHash: checked.issuance.secretHash,
      clientSeed: clientSeed.seed,
      cluster: checked.cluster,
      slot: slot.slot,
      blockhash: slot.blockhash,
      slotSource: kit === undefined ? 2 : 1,
    });
    const signed = options.session.signStart(checked.domain, start);
    parts.seeds.consume(clientSeed);
    keep({
      start,
      signed,
      ...(kit === undefined ? {} : { degraded: config.degraded }),
    });
    return submit(hexBody(start, signed.signature, snapshot.roundId));
  };

  const see = async (
    snapshot: RoundSnapshot,
    changed: boolean,
  ): Promise<void> => {
    keepReceipt(snapshot.startReceipt);
    if (phase !== "waiting" || snapshot.start === undefined) return;
    phase = "done";
    // W-52's Snapshot checks failed: the round is failed, nothing is signed.
    if (changed) return;
    const checked = checkStart(
      { ...options, sessionId: parts.sessionId, modeCost: parts.modeCost },
      { ...snapshot, start: snapshot.start },
    );
    if (typeof checked === "string") return keep({ failure: checked });
    try {
      await sign(checked, snapshot);
    } catch (error) {
      // The lock lost, the session ended, or a broken random source: no start.
      if (!(error instanceof Error)) throw error;
      lastError = error;
    }
  };

  return Object.freeze({
    see,
    failure: () => evidence.failure,
    lastError: () => lastError,
    evidence: () => evidence,
  });
};
