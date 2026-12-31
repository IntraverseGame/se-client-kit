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
import { isRoundOver } from "./snapshot-reading.ts";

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
  let stale: ValidSnapshotV2 | undefined;
  let proceeding: Promise<void> | undefined;
  // `begin` stopped waiting for the commitment (W-84).
  let waited = false;
  // Given up (RFC-011 section B): never signed, whatever shows later.
  let abandoned = false;
  // The receipt was accepted with no result in the answer (RFC-011 section D).
  let noResult = false;
  // Ended for the page at its receipt, for good: no read can show it.
  let endedAtReceipt = false;
  // The read after a start deadline with no receipt is in progress (W-86).
  let expiring = false;
  // The latest Snapshot read in that does not show the round over.
  let open: ValidSnapshotV2 = first;
  const channel = createSeededChannel(c, snapshot => observe(snapshot));
  const { delivery, actions, refresh } = channel;

  const proceed = (): Promise<void> => {
    // A round of the page failed a check (W-88): a round not yet signed is
    // given up here too, whenever its commitment arrives, and never signed.
    if (proceeding === undefined && options.halted?.() === true) {
      reconsider();
      return Promise.resolve();
    }
    proceeding ??= runStart(c, {
      refresh,
      stopped: delivery.fail,
      resulted: () => options.onResult?.(),
      gaveUp: () => {
        abandoned = true;
      },
      // RFC-011 section F: no receipt proves nothing about the round's outcome.
      // Decided at the deadline, before any read: one that is not the newest
      // cannot be read, so it ends for the page at once with no result, as
      // one ended at its receipt, claims no refund, and is not read. The
      // newest, and the one round of a page without overlap, keeps W-86's
      // rule: it stays in flight until its read lands. A read that shows it
      // over settles it; one that fails, or shows it not over with no
      // receipt, proves nothing either, so it ends for the page with no
      // result the same way (RFC-011 decision 21).
      expired: async () => {
        if (
          c.receipt === undefined &&
          !over(c) &&
          !failed(c) &&
          options.newest?.() === false
        ) {
          endedAtReceipt = true;
          options.onResult?.();
          return;
        }
        expiring = true;
        try {
          await refresh();
        } finally {
          expiring = false;
        }
        if (c.receipt === undefined && !over(c) && !failed(c)) {
          endedAtReceipt = true;
        }
        options.onResult?.();
      },
      noResult: () => {
        noResult = true;
        endAtReceipt();
        // Released in bet order now, whenever the receipt came.
        if (endedAtReceipt) options.onResult?.();
      },
    }).catch((error: unknown) => {
      if (!(error instanceof Error)) throw error;
      delivery.fail(error);
    });
    return proceeding;
  };

  const observe = async (snapshot: ValidSnapshotV2): Promise<void> => {
    stale = undefined;
    // A Snapshot that changed the session is not read in (W-53), of any round:
    // an action's answer reaches the round without the session's own read.
    if (options.admit?.(snapshot) === false) return;
    if (snapshot.status === "idle" || snapshot.roundId !== c.roundId) return;
    c.newest = Math.max(c.newest, snapshot.version);
    if (!readIn(c, snapshot, delivery.busy())) {
      stale = snapshot;
      return;
    }
    if (!isRoundOver(c.latest)) open = c.latest;
    await channel.resendLost(snapshot);
    // The newest round takes a commitment that arrives after `begin` stopped
    // waiting (W-86); a given-up round never does.
    if (c.commitment !== undefined && !failed(c) && !abandoned) void proceed();
  };

  // RFC-011 section D: a book round whose receipt was accepted with no result
  // ends for the page at its receipt once it is not the newest round (a newer
  // bet's round is held), for good. The newest round waits for the read
  // (W-86); without overlap every round is the newest.
  const endAtReceipt = (): void => {
    if (
      endedAtReceipt ||
      !noResult ||
      over(c) ||
      failed(c) ||
      options.newest?.() !== false
    ) {
      return;
    }
    endedAtReceipt = true;
  };

  // RFC-011 section B: a round with no signed start is given up, for good, when
  // a round of the page failed a check (W-88), or as soon as it is both past
  // W-84's wait with no commitment and no longer the newest round (a newer
  // bet's round is held), whichever comes later. Decided only at those events
  // (the wait's end, a newer round held, a failed check), never by a read.
  // Nothing is signed for it afterwards.
  const reconsider = (): void => {
    endAtReceipt();
    if (abandoned || failed(c) || c.startHash !== undefined) return;
    if (proceeding !== undefined) return;
    abandoned =
      options.halted?.() === true ||
      (waited && c.commitment === undefined && options.newest?.() === false);
  };

  const begin = async (): Promise<void> => {
    await observe(first);
    await waitForCommitment(c, refresh);
    waited = true;
    reconsider();
    if (c.commitment !== undefined && !abandoned) await proceed();
  };

  return redacting({
    roundId: c.roundId,
    bet: options.request.bet,
    grantId: options.request.grantId,
    verdict: () => verdictOf(c),
    phase: () => c.signer?.phase() ?? "unopened",
    latest: (): ValidSnapshotV2 => c.latest,
    over: () => over(c),
    result: () => c.result,
    unread: () => c.board === "unread",
    // A copy that only confirms what the start's answer gave (W-86).
    repeats: (): boolean => c.result !== undefined || c.board !== undefined,
    lastError: delivery.lastError,
    unconfirmed: channel.unconfirmed,
    pending: () => pendingOf(c.signer),
    staleRead: (): ValidSnapshotV2 | undefined => stale,
    observe,
    refresh,
    checkAgain: refresh,
    pick: actions.pick,
    cashOut: actions.cashOut,
    cashOutOffered: actions.cashOutOffered,
    seeded: () => seededOf(c),
    givenUp: () => abandoned,
    reconsider,
    endedAtReceipt: () => endedAtReceipt,
    lastOpen: (): ValidSnapshotV2 => open,
    // In flight until the read after its start deadline has landed (W-86).
    inFlight: () =>
      expiring ||
      (!over(c) &&
        !failed(c) &&
        c.stage !== "refused" &&
        !abandoned &&
        !endedAtReceipt),
    begin,
    abortEvidence: (): void => {
      fail(c, { check: "evidence" });
    },
  });
};
