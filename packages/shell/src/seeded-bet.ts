// The wire of a player-seed bet (W-83, W-84): the bet itself, and the recovery
// of a bet with no answer, which is never repeated.

import {
  getSnapshot,
  type Clock,
  startRound,
  type StartRoundRequest,
} from "@intraverse/se-client-play-client";
import { sameHex } from "@intraverse/se-client-signing";

import { boundedAnySnapshot } from "./bounded-validation.ts";
import type { ExpectedDelegation } from "./delegation-check.ts";
import { ShellError } from "./errors.ts";
import { isCallError, startMayBeStored } from "./round-request.ts";
import type { PlayerSeedStartOptions } from "./seeded-start-types.ts";
import { type AnySnapshot, isV1 } from "./session-snapshot.ts";

/** How long a bet with no answer is polled before the shell stops waiting. */
export const BET_RECOVERY_MS = 15_000;
const BET_POLL_FIRST_MS = 500;
const BET_POLL_MAX_MS = 2_000;

const sleep = (clock: Clock, ms: number): Promise<void> =>
  new Promise(resolve => {
    clock.setTimeout(resolve, ms);
  });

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
 * W-84's recovery of a bet with no answer: polls `getSnapshot` until a round
 * whose commitment carries `playerSeedHash` shows (it is the bet's), the engine
 * says no round was made (`idle`) or another round stands, or `BET_RECOVERY_MS`
 * has passed. `"idle"` means this bet made no round; `"unknown"`, that its fate
 * is not known.
 */
const recoverBet = async (
  options: BetWire,
  playerSeedHash: string,
): Promise<AnySnapshot | "idle" | "unknown"> => {
  const { clock } = options;
  let wait = BET_POLL_FIRST_MS;
  for (let waited = 0; waited < BET_RECOVERY_MS; waited += wait) {
    // oxlint-disable-next-line no-await-in-loop -- the polls are in turn
    await sleep(clock, wait);
    if (options.ended()) return "unknown";
    wait = Math.min(wait * 2, BET_POLL_MAX_MS);
    let snapshot: AnySnapshot | undefined;
    try {
      // oxlint-disable-next-line no-await-in-loop -- the polls are in turn
      const result = await getSnapshot(options.transport, {
        authorization: options.authorization,
      });
      snapshot = boundedAnySnapshot(result.body);
    } catch (error) {
      if (!isCallError(error)) throw error;
    }
    if (snapshot === undefined) continue;
    if (snapshot.status === "idle") return "idle";
    // A round of the other rule set is the bet's only while it is new.
    if (isV1(snapshot)) {
      return snapshot.status === "starting" ? snapshot : "unknown";
    }
    if (snapshot.proofs === undefined) continue;
    // Another round's seed hash: this bet's fate is not known by it.
    return sameHex(snapshot.proofs.commitment.playerSeedHash, playerSeedHash)
      ? snapshot
      : "unknown";
  }
  return "unknown";
};

export type BetWire = Pick<
  PlayerSeedStartOptions["block"],
  "transport" | "authorization"
> &
  Pick<PlayerSeedStartOptions, "ended"> & { readonly clock: Clock };

/**
 * Sends the bet and gives the Snapshot that answers it, read from the answer
 * or, for a bet with no answer, recovered by polling (W-84). `drop` is called
 * when the bet made no round, so its seed is not kept; a bet that may still
 * have made one keeps it, and the failure is thrown for the session to show.
 */
export const sendBet = async (
  options: BetWire,
  body: StartRoundRequest,
  drop: () => void,
): Promise<AnySnapshot> => {
  let failure: unknown;
  try {
    const answer = await startRound(options.transport, body, {
      authorization: options.authorization,
    });
    const snapshot = boundedAnySnapshot(answer.body);
    if (snapshot !== undefined && snapshot.status !== "idle") return snapshot;
    // A 200 that is no round to take in: the bet may be stored all the same.
    failure = new ShellError("snapshot-rejected");
  } catch (error) {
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
  if (recovered === "idle") drop();
  if (recovered === "idle" || recovered === "unknown") throw failure;
  return recovered;
};
