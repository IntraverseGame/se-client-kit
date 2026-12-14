// The wire of a player-seed bet (W-83, W-84): the bet itself, and the recovery
// of a bet with no answer, which is never repeated.

import {
  type CancelSignal,
  getSnapshot,
  type Clock,
  type PlayResult,
  startRound,
  type StartRoundRequest,
} from "@intraverse/se-client-play-client";
import { sameHex } from "@intraverse/se-client-signing";
import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import { boundedSnapshot } from "./bounded-validation.ts";
import type { ExpectedDelegation } from "./delegation-types.ts";
import { ShellError } from "./errors.ts";
import { isCallError, startMayBeStored } from "./round-request.ts";
import type { PlayerSeedStartOptions } from "./seeded-start-types.ts";

/**
 * How long a bet with no answer is polled before the shell stops waiting:
 * elapsed time on the injected clock from the start of the recovery, every wait
 * and every read included (W-84, RFC-011 section B).
 */
export const BET_RECOVERY_MS = 15_000;
const BET_POLL_FIRST_MS = 500;
const BET_POLL_MAX_MS = 2_000;

const sleep = (clock: Clock, ms: number): Promise<void> =>
  new Promise(resolve => {
    clock.setTimeout(resolve, ms);
  });

const noop = (): void => {};

// The kit compiles without the DOM library: the platform's `AbortController`,
// typed here, as `play-client` reads it.
type GlobalWithAbort = {
  readonly AbortController?: new () => {
    readonly signal: CancelSignal;
    readonly abort: () => void;
  };
};

/** The platform `AbortController`, when there is one. */
const platformAbortController = ():
  | { readonly signal: CancelSignal; readonly abort: () => void }
  | undefined => {
  const { AbortController } = globalThis as GlobalWithAbort;
  return AbortController === undefined ? undefined : new AbortController();
};

/**
 * One read of the recovery, bounded by its end `endMs` on the injected clock:
 * at the end the read is aborted through the platform `AbortController` (the
 * transport stops its request and its retries) and `late` is given at once,
 * whatever the transport does.
 */
const readBefore = async (
  options: BetWire,
  endMs: number,
): Promise<PlayResult<unknown> | "late"> => {
  const { clock } = options;
  const controller = platformAbortController();
  let timer: unknown;
  const late = new Promise<"late">(resolve => {
    timer = clock.setTimeout(
      () => {
        controller?.abort();
        resolve("late");
      },
      Math.max(0, endMs - clock.now()),
    );
  });
  const call = getSnapshot(options.transport, {
    authorization: options.authorization,
    ...(controller === undefined ? {} : { signal: controller.signal }),
  });
  // The aborted read's own failure, after `late`, is not the recovery's.
  call.catch(noop);
  try {
    return await Promise.race([call, late]);
  } finally {
    clock.clearTimeout(timer);
  }
};

/** `keyDelegation` as the bet carries it (W-70). */
export const keyDelegationOf = (
  delegation: ExpectedDelegation,
): NonNullable<StartRoundRequest["keyDelegation"]> => ({
  wallet: delegation.wallet,
  expiry: delegation.expiry,
  noticeHash: delegation.noticeHash,
  signature: delegation.signature,
});

/**
 * Whether `body` is a `se.snapshot/1` document: the old rule set's, refused
 * (W-82).
 */
const isOldRule = (body: unknown): body is { readonly status?: unknown } =>
  typeof body === "object" &&
  body !== null &&
  (body as { readonly schema?: unknown }).schema === "se.snapshot/1";

/**
 * W-84's recovery of a bet with no answer: polls `getSnapshot` until a round
 * whose commitment carries `playerSeedHash` shows (it is the bet's), the engine
 * says no round was made (`idle`) or another round stands, or `BET_RECOVERY_MS`
 * has passed. `"idle"` means this bet made no round; `"unknown"`, that its fate
 * is not known.
 */
const recoverBet = async (
  options: BetWire,
  playerSeedHash: string,
): Promise<ValidSnapshotV2 | "idle" | "old-rule" | "unknown"> => {
  const { clock } = options;
  // Elapsed time, not a sum of the waits: a slow read counts too.
  const endMs = clock.now() + BET_RECOVERY_MS;
  let wait = BET_POLL_FIRST_MS;
  while (clock.now() < endMs) {
    // oxlint-disable-next-line no-await-in-loop -- the polls are in turn
    await sleep(clock, Math.min(wait, endMs - clock.now()));
    if (options.ended() || clock.now() >= endMs) return "unknown";
    wait = Math.min(wait * 2, BET_POLL_MAX_MS);
    let snapshot: ValidSnapshotV2 | undefined;
    try {
      // oxlint-disable-next-line no-await-in-loop -- the polls are in turn
      const result = await readBefore(options, endMs);
      if (result === "late") return "unknown";
      // A round of the old rule set is the bet's only while it is new.
      if (isOldRule(result.body)) {
        return result.body.status === "starting" ? "old-rule" : "unknown";
      }
      snapshot = boundedSnapshot(result.body);
    } catch (error) {
      if (!isCallError(error)) throw error;
    }
    if (snapshot === undefined) continue;
    if (snapshot.status === "idle") return "idle";
    if (snapshot.proofs === undefined) continue;
    // Another round's seed hash: this bet's fate is not known by it.
    return sameHex(snapshot.proofs.commitment.playerSeedHash, playerSeedHash)
      ? snapshot
      : "unknown";
  }
  return "unknown";
};

export type BetWire = Pick<
  PlayerSeedStartOptions["wire"],
  "transport" | "authorization"
> &
  Pick<PlayerSeedStartOptions, "ended"> & { readonly clock: Clock };

/**
 * Sends the bet and gives the Snapshot that answers it, read from the answer
 * or, for a bet with no answer, recovered by polling (W-84). `drop` is called
 * when the bet made no round, so its seed is not kept; a bet that may still
 * have made one keeps it, and the failure is thrown for the session to show. An
 * answer of the old rule set (`se.snapshot/1`) is `old-rule-refused`: the seed
 * is dropped and nothing is read in (W-82).
 */
export const sendBet = async (
  options: BetWire,
  body: StartRoundRequest,
  drop: () => void,
): Promise<ValidSnapshotV2> => {
  let failure: unknown;
  try {
    const answer = await startRound(options.transport, body, {
      authorization: options.authorization,
    });
    if (isOldRule(answer.body)) {
      drop();
      throw new ShellError("old-rule-refused");
    }
    const snapshot = boundedSnapshot(answer.body);
    if (snapshot !== undefined && snapshot.status !== "idle") return snapshot;
    // A 200 that is no round to take in: the bet may be stored all the same.
    failure = new ShellError("snapshot-rejected");
  } catch (error) {
    if (error instanceof ShellError && error.code === "old-rule-refused") {
      throw error;
    }
    if (!startMayBeStored(error)) {
      drop();
      throw error;
    }
    failure = error;
  }
  // No usable answer: never a second bet with this seed (W-83); the Snapshot
  // says. Only an `idle` read shows that no round was made; any other end of
  // the wait keeps the seed, whose bet may yet have made a round.
  const recovered = await recoverBet(options, body.playerSeedHash ?? "");
  if (recovered === "idle" || recovered === "old-rule") drop();
  if (recovered === "old-rule") throw new ShellError("old-rule-refused");
  if (recovered === "idle" || recovered === "unknown") throw failure;
  return recovered;
};
