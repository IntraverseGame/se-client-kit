// One round of the player-seed rule set, for both game kinds (W-82 to W-88):
// the commitment check, the one signed start and its resend, the receipt check,
// the config round's transcript root, and the reveal check, as one state
// machine over the round's Snapshots. It is driven by `observe` (every
// validated Snapshot of the round) and by one `begin` that runs the start to
// its receipt. A failed check puts the round in the failed-round state and
// stops every signature and send for it; the page takes no further bet (the
// session reads `failed`, W-88). The evidence store is written in W-85's order:
// the commitment before the start is signed, the signed start before it is
// first sent, then the receipt and `s`. Nothing here holds the action key (the
// signing session signs) or the play token (the injected `Authorization`).

import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import { redacting } from "./redaction.ts";
import { pendingOf } from "./round-signer.ts";
import { createSeededChannel } from "./seeded-channel.ts";
import { fail, failed, over, seededOf, verdictOf } from "./seeded-core.ts";
import type { SeededRoundOptions } from "./seeded-options.ts";
import { runStart, waitForCommitment } from "./seeded-run.ts";
import { createCore, readIn } from "./seeded-take.ts";
import type { SessionRound } from "./session-round.ts";
import { type AnySnapshot, isV2 } from "./session-snapshot.ts";

export type SeededRound = SessionRound & {
  /**
   * Runs the start (W-84, W-86): waits for the commitment, checks it, signs and
   * sends the start until a verified receipt or the deadline, and reads the
   * round after it. Resolves when that is done; never rejects for a refusal,
   * which is the round's state.
   */
  readonly begin: () => Promise<void>;
  /** The evidence store refused the round's record: nothing is signed or sent. */
  readonly abortEvidence: () => void;
};

export const createSeededRound = (
  options: SeededRoundOptions,
  first: ValidSnapshotV2,
): SeededRound => {
  const c = createCore(options, first);
  let stale: AnySnapshot | undefined;
  let proceeding: Promise<void> | undefined;
  const channel = createSeededChannel(c, snapshot => observe(snapshot));
  const { delivery, actions, refresh } = channel;

  const proceed = (): Promise<void> => {
    proceeding ??= runStart(c, { refresh, stopped: delivery.fail }).catch(
      (error: unknown) => {
        if (!(error instanceof Error)) throw error;
        delivery.fail(error);
      },
    );
    return proceeding;
  };

  const observe = async (snapshot: AnySnapshot): Promise<void> => {
    stale = undefined;
    // A Snapshot that changed the session is not read in (W-53), of any round:
    // an action's answer reaches the round without the session's own read.
    if (options.admit?.(snapshot) === false) return;
    if (
      !isV2(snapshot) ||
      snapshot.status === "idle" ||
      snapshot.roundId !== c.roundId
    ) {
      return;
    }
    c.newest = Math.max(c.newest, snapshot.version);
    if (!readIn(c, snapshot)) {
      stale = snapshot;
      return;
    }
    await channel.resendLost(snapshot);
    // A commitment that arrives after `begin` stopped waiting still starts.
    if (c.commitment !== undefined && !failed(c)) void proceed();
  };

  const begin = async (): Promise<void> => {
    await observe(first);
    await waitForCommitment(c, refresh);
    if (c.commitment !== undefined) await proceed();
  };

  return redacting({
    roundId: c.roundId,
    bet: options.request.bet,
    grantId: options.request.grantId,
    verdict: () => verdictOf(c),
    phase: () => c.signer?.phase() ?? "unopened",
    latest: (): AnySnapshot => c.latest,
    over: () => over(c),
    cancel: (): "none" => "none",
    lastError: delivery.lastError,
    unconfirmed: channel.unconfirmed,
    pending: () => pendingOf(c.signer),
    staleRead: (): AnySnapshot | undefined => stale,
    observe,
    refresh,
    checkAgain: refresh,
    pick: actions.pick,
    cashOut: actions.cashOut,
    cashOutOffered: actions.cashOutOffered,
    seeded: () => seededOf(c),
    begin,
    abortEvidence: (): void => {
      fail(c, { check: "evidence" });
    },
  });
};
