// The shell's own Snapshot read after a book round's early result (W-86): the
// round's result came from the start's answer, and the next bet is already
// unlocked. The session reads the Snapshot in the background with W-35's
// backoff until it holds a Snapshot of the round that shows it over (`won` or
// `lost`), for W-87's reveal and agreement checks, for the game's playback
// (W-55), the verify link (W-39), and the balance (W-34). It stops on a typed
// error, a rejected read, the session's end or change, the round's failure,
// or a read that shows another round (the session moved on). There is no
// "taking longer" notice, and the Wrapper's poll is not started for it. A read
// that fails, or that arrives late, changes nothing the player sees: only a
// validated Snapshot reaches the UI, which drops a stale one (W-29).

import type { SessionRound } from "./session-round.ts";
import type { SessionRead } from "./session-types.ts";
import { isRoundOver } from "./snapshot-reading.ts";

/** The waits before each repeat of the read: W-35's backoff, then its last. */
export const FOLLOW_WAITS_MS: readonly number[] = Object.freeze([
  500, 1_000, 2_000,
]);

export type FollowHost = {
  /** The session's Snapshot read: validated, seen by the current round. */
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

const waitOf = (repeat: number): number =>
  FOLLOW_WAITS_MS[Math.min(repeat, FOLLOW_WAITS_MS.length) - 1] ?? 0;

/**
 * Whether `flow` is a book round whose result came from its start's answer and
 * that no read showed over yet: the session follows it (W-86).
 */
export const needsFollow = (flow: SessionRound): boolean =>
  flow.result() !== undefined && !settled(flow);

/**
 * Reads the Snapshot until it shows `flow` over (W-86). The first read goes at
 * once; each repeat waits W-35's backoff. Resolves when it stops; never rejects
 * for a failed read.
 */
export const followResult = async (
  host: FollowHost,
  flow: SessionRound,
): Promise<void> => {
  for (let repeat = 0; ; repeat += 1) {
    if (repeat > 0) {
      // oxlint-disable-next-line no-await-in-loop -- the reads are in turn
      await host.sleep(waitOf(repeat));
    }
    if (host.closed() || settled(flow)) return;
    // oxlint-disable-next-line no-await-in-loop -- the reads are in turn
    const outcome = await host.read();
    if (host.closed()) return;
    if (outcome.kind === "network") continue;
    // A typed error, a rejected read, or a refusal stops it (W-35).
    if (outcome.kind !== "snapshot") return;
    const { snapshot } = outcome;
    const ofRound =
      snapshot.status !== "idle" && snapshot.roundId === flow.roundId;
    // A next bet made another round current: the session's read did not show
    // this one to the round, so it is shown here (its own guards apply).
    if (ofRound && host.current() !== flow) {
      // oxlint-disable-next-line no-await-in-loop -- the reads are in turn
      await flow.observe(snapshot);
    }
    host.answer(outcome);
    if (!ofRound) return;
  }
};
