// The shell's own Snapshot read after a book round's early result (W-86): the
// round's result came from the start's answer, and the next bet is already
// unlocked. The session reads the Snapshot in the background with W-35's
// backoff until it holds a Snapshot of the round that shows it over (`won` or
// `lost`), for W-87's reveal and agreement checks, for the game's playback
// (W-55), the verify link (W-39), and the balance (W-34). It stops on a typed
// error, a rejected read, the session's end or change, the round's failure,
// a read that shows another round (the session moved on), or, before its next
// read, once a next bet made another round the session's (a read already in
// flight then is still checked, and only one that shows the round over reaches
// the UI). There is no "taking longer" notice, and the Wrapper's poll is not
// started for it. A read that fails, or that arrives late, changes nothing the
// player sees: only a validated Snapshot reaches the UI, which drops a stale
// one (W-29). A result that came after its start was answered (a commitment
// that came after `begin` stopped waiting, W-84) is told to the UI at once, as
// the round's latest Snapshot, not after the read.

import type { SessionRound } from "./session-round.ts";
import type { SessionRead } from "./session-types.ts";
import { isRoundOver } from "./snapshot-reading.ts";

/** The waits before each repeat of the read: W-35's backoff, then its last. */
export const FOLLOW_WAITS_MS: readonly number[] = Object.freeze([
  500, 1_000, 2_000,
]);

export type FollowHost = {
  /**
   * The session's Snapshot read: validated, seen by the current round. A read
   * of the followed round once another round is current is not shown to the
   * session's open-round guard or the game (session-reads.ts).
   */
  readonly read: () => Promise<SessionRead>;
  /** The round the session holds now. */
  readonly current: () => SessionRound | undefined;
  /** The session ended or changed: nothing more is read. */
  readonly closed: () => boolean;
  readonly sleep: (ms: number) => Promise<void>;
  /** Hands a validated read to the UI. */
  readonly answer: (read: SessionRead) => void;
};

/** Whether the round needs no more reading: it failed, or a read shows it over. */
const settled = (flow: SessionRound): boolean =>
  flow.verdict().state === "failed" || isRoundOver(flow.latest());

// The pace of a board's reads once a typed error stands.
const TYPED_ERROR_WAIT_MS = 10_000;

const waitOf = (repeat: number): number =>
  FOLLOW_WAITS_MS[Math.min(repeat, FOLLOW_WAITS_MS.length) - 1] ?? 0;

/**
 * Whether the session follows `flow` (W-86): a book round whose result came
 * from its start's answer and that no read showed over yet, or a config round
 * whose board was opened from the answer and that no read reached yet.
 */
export const needsFollow = (flow: SessionRound): boolean =>
  (flow.result() !== undefined || flow.unread()) && !settled(flow);

/**
 * Reads the Snapshot until `flow` no longer needs it (`needsFollow`): a book
 * round shown over, a config round read past `starting` (W-86). The first read
 * goes at once; each repeat waits W-35's backoff. Resolves when it stops; never
 * rejects for a failed read.
 */
export const followResult = async (
  host: FollowHost,
  flow: SessionRound,
): Promise<void> => {
  // A typed error was told to the UI: it is told once.
  let told = false;
  for (let repeat = 0; ; repeat += 1) {
    if (repeat > 0) {
      // oxlint-disable-next-line no-await-in-loop -- the reads are in turn
      await host.sleep(told ? TYPED_ERROR_WAIT_MS : waitOf(repeat));
    }
    // A next bet made another round the session's: no further read is made
    // for this one (the engine shows the next round), so reads never pile up.
    // A read already in flight is still taken in, below.
    if (host.closed() || !needsFollow(flow) || host.current() !== flow) return;
    // oxlint-disable-next-line no-await-in-loop -- the reads are in turn
    const outcome = await host.read();
    if (host.closed()) return;
    if (outcome.kind !== "snapshot") {
      // A board no read has reached: the UI is told and the reads go on, so the
      // balance and the round catch up (W-42); after a typed error, told once,
      // at a slow pace. A rejected read blocks the page.
      if (flow.unread()) {
        if (outcome.kind !== "problem" || !told) host.answer(outcome);
        told ||= outcome.kind === "problem";
        if (outcome.kind !== "rejected") continue;
      }
      // A book round's result is shown already: no response is read again, a
      // typed error, a rejected read, or a refusal stops it (W-35).
      if (outcome.kind === "network") continue;
      return;
    }
    const { snapshot } = outcome;
    const ofRound =
      snapshot.status !== "idle" && snapshot.roundId === flow.roundId;
    if (ofRound && host.current() !== flow) {
      // A next bet made another round current: the session's read did not
      // show this one to the round (nor to the session's open-round guard),
      // so it is shown here (its own guards apply). Only a read that shows
      // the round over reaches the UI: an earlier state of it would replace
      // the result shown (W-86).
      // oxlint-disable-next-line no-await-in-loop -- the reads are in turn
      await flow.observe(snapshot);
      if (isRoundOver(snapshot)) host.answer(outcome);
      return;
    }
    host.answer(outcome);
    if (!ofRound) return;
  }
};

export type FollowerHost = Omit<FollowHost, "read" | "sleep"> & {
  /** The session's read for the followed round (`FollowHost.read`). */
  readonly read: (flow: SessionRound) => Promise<SessionRead>;
  readonly clock: {
    readonly setTimeout: (callback: () => void, ms: number) => unknown;
  };
  /** Gives the game and the UI the round's latest Snapshot, unread. */
  readonly tell: (flow: SessionRound) => void;
};

export type Follower = {
  /** An action of the round was answered: its start, at the latest. */
  readonly answered: (flow: SessionRound) => void;
  /** Follows the round once, whenever its result came (W-86). */
  readonly follow: (flow: SessionRound) => void;
};

export const createFollower = (host: FollowerHost): Follower => {
  const followed = new WeakSet<SessionRound>();
  const answered = new WeakSet<SessionRound>();
  return Object.freeze({
    answered: (flow: SessionRound): void => {
      answered.add(flow);
    },
    follow: (flow: SessionRound): void => {
      if (followed.has(flow) || !needsFollow(flow)) return;
      followed.add(flow);
      // No answer of the start carries this result: it is told now.
      if (answered.has(flow) && host.current() === flow && !host.closed()) {
        host.tell(flow);
      }
      void followResult(
        {
          read: () => host.read(flow),
          current: host.current,
          closed: host.closed,
          sleep: ms =>
            new Promise<void>(resolve => {
              host.clock.setTimeout(resolve, ms);
            }),
          answer: host.answer,
        },
        flow,
      );
    },
  });
};
