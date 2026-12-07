// Key custody for one session (W-9 to W-14): the signer lock, the action key,
// and the transcript state of each round the session signs for. The key is
// drawn at the open, once the lock is held (W-9, #220's slice S5: a wallet's
// delegation names its address before any start). It lives only in the
// closure of the `signing` package's signer, which this module holds and never
// returns; every use of it goes through the lock check.

import type { RandomUuid } from "@intraverse/se-client-play-client";
import {
  type Address,
  type Bytes32,
  createSigner,
  type Domain,
  domainSeparator,
  type PlayerSeedStart,
  type PlayerStart,
  type RandomSource,
  type Signature,
  type SignedPlayerStart,
  type Signer,
  SigningError,
  signPlayerSeedStart,
  signPlayerStart,
} from "@intraverse/se-client-signing";

import type { SettledInitial } from "./create-round-auth.ts";
import { ShellError } from "./errors.ts";
import { redacting } from "./redaction.ts";
import { createRoundSigner, type RoundSigner } from "./round-signer.ts";
import { acquireSignerLock, signerLockName } from "./web-lock.ts";

export type SigningSessionOptions = {
  /** The session id from the redeem; it names the lock (W-14). */
  readonly sessionId: string;
  /**
   * The platform's `navigator.locks`. Anything that is not a lock manager,
   * `undefined` included, means no Web Locks API: the session signs nothing.
   */
  readonly locks: unknown;
  /**
   * The cryptographic random source of the key (W-9). The default is the
   * platform's `crypto.getRandomValues`; tests inject their own.
   */
  readonly random?: RandomSource;
  /** `crypto.randomUUID`: one idempotency key per intent (W-36). */
  readonly randomUuid: RandomUuid;
  /**
   * The EIP-712 domain of the player's messages. PROVISIONAL: the Wrapper spec
   * assumes it comes from the environment configuration until the Play API or
   * the signed-action spec says where the shell learns it.
   */
  readonly domain: Domain;
};

/** What this page may do for the session. */
export type SessionState =
  /** It holds the lock and may sign. */
  | "signing"
  /** Another tab holds the lock: "this session is open in another tab". */
  | "held-elsewhere"
  /** No Web Locks API: it signs nothing (fail closed). */
  | "unsupported"
  /** The lock was taken away: it signs nothing more. */
  | "lost"
  /** The session ended: the key is destroyed. */
  | "ended";

/** What the shell knows of a round when it opens its transcript state. */
export type RoundOptions = {
  /** The Snapshot `roundId` (UUIDv7 text). */
  readonly roundId: string;
  /**
   * The round id as the signed messages carry it (`bytes32`): the Snapshot
   * schema's `RoundIdBytes32` form of `roundId`, the value check 3 compares
   * `newRound.roundId` with (W-26).
   */
  readonly round: Bytes32;
  /**
   * `T_0`, the Ready evidence hash the first message links to (W-18), as the
   * round's verdict settled it (W-26, check 5). The type admits only a settled
   * value: a round's transcript state is never opened with an unchecked one.
   */
  readonly initial: SettledInitial;
};

export type SigningSession = {
  readonly state: () => SessionState;
  /**
   * The action key's address (EIP-55), only while this page holds the lock. The
   * key was drawn at the open (W-9).
   */
  readonly address: () => Address;
  /** Opens the transcript state of a round (W-15); one per round. */
  readonly openRound: (options: RoundOptions) => RoundSigner;
  /** The transcript state of a round, if this session holds it (W-42). */
  readonly round: (roundId: string) => RoundSigner | undefined;
  /**
   * Signs a book round's `PlayerStart` under the draw registry `domain` (W-79):
   * once per `start.round` in this session; a second is `round-exists`, and
   * nothing is signed. The caller has checked every field first.
   */
  readonly signStart: (domain: Domain, start: PlayerStart) => SignedPlayerStart;
  /**
   * Signs a player-seed round's `PlayerSeedStart` under the registry `domain`
   * (W-86): once per `start.round` in this session, as `signStart`; a second is
   * `round-exists`, and nothing is signed. The caller has checked the
   * commitment first.
   */
  readonly signSeedStart: (
    domain: Domain,
    start: PlayerSeedStart,
  ) => SignedPlayerStart;
  /**
   * Ends the session: zeroes the key bytes (best effort), releases the lock,
   * and signs nothing more (W-7, W-11). Signed actions stay readable.
   */
  readonly end: () => void;
};

// The Snapshot schema's `RoundId`: UUIDv7, canonical lowercase text.
const ROUND_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;

const separatorOf = (domain: Domain): Bytes32 => {
  try {
    return domainSeparator(domain);
  } catch (error) {
    if (error instanceof SigningError) throw new ShellError("invalid-input");
    throw error;
  }
};

/**
 * Opens the session's key custody: requests the signer lock once (W-14) and
 * resolves when the platform answers, with the key drawn once the lock is held
 * (W-9). A page that did not get the lock draws no key and gets a session that
 * refuses every signature with `lock-not-held`. A random source that never
 * yields a valid key rejects with `key-generation`, the lock released.
 */
export const openSigningSession = async (
  options: SigningSessionOptions,
): Promise<SigningSession> => {
  const name = signerLockName(options.sessionId);
  if (name === undefined) throw new ShellError("invalid-input");
  const separator = separatorOf(options.domain);
  if (typeof options.randomUuid !== "function") {
    throw new ShellError("invalid-input");
  }
  const lock = await acquireSignerLock(options.locks, name);
  const rounds = new Map<string, RoundSigner>();
  // The rounds a start was signed for: never a second (W-79).
  const started = new Set<string>();
  let signer: Signer | undefined;
  let ended = false;

  const state = (): SessionState => {
    if (ended) return "ended";
    const held = lock.state();
    return held === "held" ? "signing" : held === "released" ? "ended" : held;
  };

  const assertLive = (): void => {
    const current = state();
    if (current === "ended") throw new ShellError("session-ended");
    if (current !== "signing") throw new ShellError("lock-not-held");
  };

  // Drawn at the open, while the lock is held (W-9); none without it.
  if (state() === "signing") {
    try {
      signer = createSigner(
        options.random === undefined ? {} : { random: options.random },
      );
    } catch (error) {
      lock.release();
      if (error instanceof SigningError) throw new ShellError("key-generation");
      throw error;
    }
  }

  const key = (): Signer => {
    assertLive();
    // Held while the session is live: the end clears it.
    if (signer === undefined) throw new ShellError("lock-not-held");
    return signer;
  };

  const sign = (digest: Bytes32): Signature => key().sign(digest);

  return redacting({
    state,
    address: (): Address => key().address,
    openRound: (round: RoundOptions): RoundSigner => {
      assertLive();
      if (typeof round.roundId !== "string" || !ROUND_ID.test(round.roundId)) {
        throw new ShellError("invalid-input");
      }
      if (rounds.has(round.roundId)) throw new ShellError("round-exists");
      const opened = createRoundSigner({
        domainSeparator: separator,
        roundId: round.roundId,
        round: round.round,
        initial: round.initial,
        sign,
        assertLive,
        isEnded: (): boolean => state() === "ended",
        randomUuid: options.randomUuid,
      });
      rounds.set(round.roundId, opened);
      return opened;
    },
    round: (roundId: string): RoundSigner | undefined => rounds.get(roundId),
    signStart: (domain: Domain, start: PlayerStart): SignedPlayerStart => {
      assertLive();
      const round = start.round.toLowerCase();
      if (started.has(round)) throw new ShellError("round-exists");
      const signed = signPlayerStart(domain, start, sign);
      started.add(round);
      return Object.freeze({ ...signed });
    },
    signSeedStart: (
      domain: Domain,
      start: PlayerSeedStart,
    ): SignedPlayerStart => {
      assertLive();
      const round = start.round.toLowerCase();
      if (started.has(round)) throw new ShellError("round-exists");
      const signed = signPlayerSeedStart(domain, start, sign);
      started.add(round);
      return Object.freeze({ ...signed });
    },
    end: (): void => {
      ended = true;
      signer?.destroy();
      signer = undefined;
      lock.release();
    },
  });
};

/**
 * `openSigningSession`, answering `key-generation` when the random source never
 * yields a valid key (W-9): the lock is then released.
 */
export const openKeyedSession = async (
  options: SigningSessionOptions,
): Promise<SigningSession | "key-generation"> => {
  try {
    return await openSigningSession(options);
  } catch (error) {
    if (error instanceof ShellError && error.code === "key-generation") {
      return "key-generation";
    }
    throw error;
  }
};
