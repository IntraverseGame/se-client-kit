// The fake Play API's signed start (RFC-008, W-76 to W-81, T-61): the engine's
// side of one signed-start book round, as computed answers of `getSnapshot`,
// `rounds:start`, and `rounds:submitStart` (the backend's published
// `specs/play-api/submit-start.md`, `specs/signed-actions/player-start.md`, and
// round codes).
//
// - `rounds:start` answers the round `starting` with `start` (the vendored
//   `StartIssued`, signed-start-round.ts), the start's bet checked against the
//   stake and its `actionKey` against the round harness's scripted key.
// - A body off its wire form (`0x` hex for the `bytes32` fields, a decimal
//   `stake` and `slot`, `slotSource` 1 or 2, a 65-byte signature) is answered
//   400 `INVALID_ARGUMENT` before the engine, as the BFF does: it is not a
//   start, and the round, the starts, and the receipts stay as they were.
// - The first start is checked against the round as the engine's table orders
//   it: `roundId`, `round`, `session`, and `currency` (`WRONG_ROUND`),
//   `secretHash` (`WRONG_SECRET_HASH`), `cluster` (`WRONG_CLUSTER`), the slot
//   and blockhash (the fallback's for `slotSource` 2, the kit's scripted head
//   block for 1: `WRONG_BLOCKHASH`), and `stake` (`STAKE_MISMATCH`). The
//   signature is not recovered (signed-start-round.ts says why): `BAD_SIGNATURE`
//   comes only from `refuseNext`, where a recovery failure would sit, as does
//   any other code. A refused first start voids the round (`SIGNED_START_FAILED`,
//   422, its detail the refusal code).
// - `lateNext` takes the next first start as arrived after the round's
//   deadline: the round is voided `PREPARATION_TIMEOUT`, a retryable 503 with
//   the detail `START_TIMEOUT` (se-client-kit#337; the backend's own 503 drops
//   the detail today, so its line shows once it sends it).
// - An accepted start binds the draw from the client seed, the signed
//   blockhash, and the round's secret (`bookSeed`) and answers the round `won`;
//   `failAcceptedAnswer` loses that one answer (a failed connection, or a 503
//   `UNAVAILABLE` as when only the receipt could not be signed), the start
//   still accepted.
// - In any state, the identical bytes again answer the round as it stands (its
//   Snapshot, or the void's problem), and a different start is `SECOND_START`
//   (422), which changes nothing.
// - `startReceipt` (the vendored `StartReceived`) is carried only where the
//   start is the vector's exact one, whose digest the receipt signs (the
//   backend gives every stored start one).
// - `getSnapshot` answers the round as it stands: idle, `starting` with
//   `start`, `won`, or idle again after a void (`version` 8, so it is newer).
//
// Every distinct start received is kept in order (`starts`; an identical resend
// is the same start), never logged.

import {
  isVectorStart,
  isWellFormed,
  refusalOf,
} from "./fake-play-start-checks.ts";
import type { Answer } from "./fake-play-wire.ts";
import { startCheck } from "./round-vector.ts";
import {
  awaitingSnapshot,
  bookSeed,
  type Fallback,
  idleSnapshot,
  type PlayerStartWire,
  START_ROUND,
  VECTOR_FALLBACK,
  VECTOR_START,
  wonSnapshot,
} from "./signed-start-round.ts";

/** The voided round's idle read: after `starting` (5), so never stale (W-29). */
const VOIDED_VERSION = 8;

type Json = Readonly<Record<string, unknown>>;

const isRecord = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** A received start: the request body as it came, in its JSON text. */
export type ReceivedStart = {
  readonly body: unknown;
  readonly text: string;
};

export type StartEngineOptions = {
  /** The kit's own sample the engine accepts as `slotSource` 1 (W-78). */
  readonly kitSlot?: Fallback;
  /** The `start.fallback` the round offers; the vector's by default. */
  readonly fallback?: Fallback;
};

export type StartEngine = {
  readonly getSnapshot: Answer<"getSnapshot">;
  readonly startRound: Answer<"startRound">;
  readonly submitStart: Answer<"submitStart">;
  /** The round's state: `idle`, `awaiting`, `bound`, or `void`. */
  readonly state: () => "idle" | "awaiting" | "bound" | "void";
  /** Every distinct start submitted, in order of arrival. */
  readonly starts: () => readonly ReceivedStart[];
  /** The bound draw's seed, once a start was accepted. */
  readonly drawSeed: () => string | undefined;
  /** Refuses the next first start with this refusal code, whatever it holds. */
  readonly refuseNext: (code: string) => void;
  /** Takes the next first start as late: the round is voided `START_TIMEOUT`. */
  readonly lateNext: () => void;
  /** Loses the answer to the next start the round accepts; it stays accepted. */
  readonly failAcceptedAnswer: (how: "network-failure" | "unavailable") => void;
};

const INVALID_ARGUMENT: Answer<"submitStart"> = {
  kind: "own-problem",
  code: "INVALID_ARGUMENT",
  status: 400,
};

const refusedProblem = (
  code: "SIGNED_START_FAILED" | "SECOND_START",
  detail: string | undefined,
  receipt: boolean,
): Answer<"submitStart"> => ({
  kind: "problem-document",
  body: {
    type: "about:blank",
    title: "Play error",
    status: 422,
    code,
    retryable: false,
    requestId: `req_fake_${code.toLowerCase()}`,
    ...(detail === undefined ? {} : { detail }),
    ...(receipt ? { startReceipt: { ...START_ROUND.receipt } } : {}),
  },
});

/** A late start's void: a retryable 503 `PREPARATION_TIMEOUT` (#337). */
const LATE_START: Answer<"submitStart"> = {
  kind: "problem-document",
  body: {
    type: "about:blank",
    title: "Play error",
    status: 503,
    code: "PREPARATION_TIMEOUT",
    retryable: true,
    requestId: "req_fake_preparation_timeout",
    detail: "START_TIMEOUT",
  },
};

/**
 * The start's bet is the stake in the round's currency, and the key the
 * round's.
 */
const betCheck = (body: unknown): string | undefined => {
  const key = startCheck(body);
  if (key !== undefined) return key;
  const bet = isRecord(body) ? body["bet"] : undefined;
  return isRecord(bet) &&
    bet["value"] === VECTOR_START.stake &&
    bet["unit"] === START_ROUND.currency
    ? undefined
    : "the start's bet is not the round's stake";
};

export const createStartEngine = (
  options: StartEngineOptions = {},
): StartEngine => {
  const fallback = options.fallback ?? VECTOR_FALLBACK;
  let state: ReturnType<StartEngine["state"]> = "idle";
  // The round's first start, the one it took or refused.
  let first: ReceivedStart | undefined;
  let seed: string | undefined;
  let refusal: string | undefined;
  let refuse: string | undefined;
  let late = false;
  let lose: "network-failure" | "unavailable" | undefined;
  const starts: ReceivedStart[] = [];

  const asItStands = (): Answer<"getSnapshot"> => {
    if (state === "awaiting") {
      return {
        kind: "snapshot-document",
        document: awaitingSnapshot(fallback),
      };
    }
    if (state === "bound" && first !== undefined) {
      const start = (first.body as { playerStart: PlayerStartWire })
        .playerStart;
      return {
        kind: "snapshot-document",
        document: wonSnapshot(start.blockhash, isVectorStart(first.body)),
      };
    }
    return {
      kind: "snapshot-document",
      document: idleSnapshot(state === "void" ? VOIDED_VERSION : undefined),
    };
  };

  /**
   * The round as it stands for its own start: its Snapshot or the void's
   * problem.
   */
  const roundsAnswer = (body: unknown): Answer<"submitStart"> =>
    state === "void"
      ? refusal === undefined
        ? LATE_START
        : refusedProblem("SIGNED_START_FAILED", refusal, isVectorStart(body))
      : asItStands();

  const submit = (body: unknown): Answer<"submitStart"> => {
    // Not a start: the BFF refuses its form, and the round waits.
    if (!isWellFormed(body)) return INVALID_ARGUMENT;
    const received = { body, text: JSON.stringify(body) };
    if (!starts.some(start => start.text === received.text)) {
      starts.push(received);
    }
    if (first !== undefined) {
      // The identical bytes answer the round; another start changes nothing.
      return received.text === first.text
        ? roundsAnswer(body)
        : refusedProblem("SECOND_START", undefined, false);
    }
    first = received;
    if (late) {
      late = false;
      state = "void";
      return roundsAnswer(body);
    }
    const why =
      refuse ??
      refusalOf(body, {
        fallback,
        ...(options.kitSlot === undefined ? {} : { kit: options.kitSlot }),
      });
    refuse = undefined;
    if (why !== undefined) {
      state = "void";
      refusal = why;
      return roundsAnswer(body);
    }
    const start = (body as { playerStart: PlayerStartWire }).playerStart;
    state = "bound";
    seed = bookSeed({
      round: VECTOR_START.round,
      blockhash: start.blockhash,
      secret: START_ROUND.roundSecret,
      clientSeed: start.clientSeed,
    });
    const lost = lose;
    lose = undefined;
    if (lost === "network-failure") return { kind: "network-failure" };
    if (lost === "unavailable") {
      return { kind: "problem", vector: "problem-default-code-unavailable" };
    }
    return asItStands();
  };

  return {
    getSnapshot: { kind: "computed", answer: () => asItStands() },
    startRound: {
      kind: "computed",
      answer: () => {
        state = "awaiting";
        return asItStands();
      },
      expect: betCheck,
    },
    submitStart: { kind: "computed", answer: submit },
    state: () => state,
    starts: () => [...starts],
    drawSeed: () => seed,
    refuseNext: code => {
      refuse = code;
    },
    lateNext: () => {
      late = true;
    },
    failAcceptedAnswer: how => {
      lose = how;
    },
  };
};
