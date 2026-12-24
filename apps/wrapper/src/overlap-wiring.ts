// Overlapping book rounds in the Wrapper (W-100, RFC-011 sections B, F, and H):
// once the game of a book session declared `overlap` (the session's depth is
// above 1), the rounds' results the shell releases in bet order show in the
// bar's status slot one after another, each for at least `RESULT_SHOW_MS`, with
// no new act of the player; with no result waiting the slot shows the last
// round's state again. The rounds of one press of several rounds (W-104) do not
// wait for one another: the newest of them released replaces the one shown at
// once, its running total covering the rest. The Bet control waits while the
// rounds in flight hold every place of the depth, and the menu lists the
// page's ended rounds from the tab's evidence (ids only, no amount). Nothing
// here is stored, logged, or sent; nothing holds a key or a token.

import type { PlaySession, SessionRead } from "@intraverse/se-client-shell";

import { createPressTotals } from "./press-total.ts";
import {
  type ProblemInput,
  roundIsOver,
  type SnapshotRead,
} from "./round-input.ts";
import { markRoundsFull } from "./rounds-full.ts";
import { overlapResultOf } from "./session-read.ts";
import type { Timers } from "./timers.ts";
import type {
  EvidenceView,
  OverlapResult,
  OverlapView,
} from "./view-options.ts";

/** The least time a released result shows before the next replaces it. */
export const RESULT_SHOW_MS = 1_500;

/** The most ended rounds the menu lists, newest first. */
export const RECENT_ROUNDS = 10;

export type OverlapPort = {
  /** The overlap view changed (or is none: no overlap on this page). */
  readonly show: (view?: OverlapView) => void;
  /** The tab's kept evidence, if any (W-98). */
  readonly evidence: () => EvidenceView | undefined;
  /** A start call is in flight: no lobby or deposit (W-49f). */
  readonly calling: (inFlight: boolean) => void;
};

export type OverlapWiring = {
  /** A read reached the UI: the Bet control's rule may have changed. */
  readonly changed: () => void;
  /** Whether bets overlap on this page (the depth is above 1). */
  readonly on: () => boolean;
  /**
   * Runs a start call beside the ones in flight (W-100): no call waits for
   * another. `settled` gets its answer, `failed` a rejection.
   */
  readonly start: (
    call: () => Promise<SessionRead>,
    settled: (read: SessionRead) => void,
    failed: () => void,
  ) => void;
  /**
   * A start's `ROUND_ACTIVE` while the page's own rounds are in flight: every
   * place is taken (RFC-011 section E). Its embedded round, the session's
   * oldest, replaces nothing: the notice shows instead. Any other read is
   * returned as it is.
   */
  readonly notice: (read: SnapshotRead) => SnapshotRead;
};

/** The timers that pace the results (the platform's when none is given). */
export type OverlapTimers = Pick<Timers, "setTimeout" | "clearTimeout">;

/** The platform's timers, when none is injected. */
const PLATFORM_TIMERS: OverlapTimers = {
  setTimeout: (callback, ms) => setTimeout(callback, ms),
  clearTimeout: handle => {
    clearTimeout(handle as ReturnType<typeof setTimeout>);
  },
};

export const wireOverlap = (
  session: PlaySession,
  injected: OverlapTimers | undefined,
  port: OverlapPort,
): OverlapWiring => {
  const timers = injected ?? PLATFORM_TIMERS;
  // The results not yet shown, each with the label of its round's press.
  const waiting: { readonly result: OverlapResult; readonly batch?: string }[] =
    [];
  // A press of several rounds shows what its rounds paid in all (W-104).
  const totals = createPressTotals();
  let shown: OverlapResult | undefined;
  let shownBatch: string | undefined;
  let timer: unknown;
  const on = (): boolean => session.depth() > 1;

  /** The ended rounds the tab keeps evidence of, newest first. */
  const recent = (): readonly string[] => {
    const inFlight = new Set(session.inFlight().roundIds);
    const kept = port.evidence()?.rounds() ?? [];
    return [...kept]
      .toReversed()
      .filter(id => !inFlight.has(id))
      .slice(0, RECENT_ROUNDS);
  };

  const publish = (): void => {
    if (!on()) {
      port.show();
      return;
    }
    // The shell's own count of free places: rounds in flight, ended rounds
    // queued behind an earlier one, and results not yet shown all hold one
    // (W-100), so a press never starts more than it takes.
    const press = totals.last();
    port.show({
      full: session.full(),
      fullForFree: session.full(true),
      places: session.places(),
      depth: session.depth(),
      ...(shown === undefined ? {} : { result: shown }),
      // Once its results have shown, a press keeps its total (W-104).
      ...(press === undefined ? {} : { press }),
      recent,
    });
  };

  // The next waiting result replaces the one shown once its least time is
  // over; with none waiting, the slot shows the last round's state again. Of
  // the waiting rounds of one press only the newest shows (W-104): its total
  // covers the others, which count as shown.
  const next = (): void => {
    timer = undefined;
    let head = waiting.shift();
    // Only into a result whose running total covers the rounds it skips.
    while (
      head?.batch !== undefined &&
      waiting[0]?.batch === head.batch &&
      waiting[0].result.total !== undefined
    ) {
      session.resultShown(head.result.roundId);
      head = waiting.shift();
    }
    shown = head?.result;
    shownBatch = head?.batch;
    if (shown !== undefined) {
      // Shown with its verify link: its record may now leave (RFC-011 H).
      session.resultShown(shown.roundId);
      timer = timers.setTimeout(next, RESULT_SHOW_MS);
    }
    publish();
  };

  session.onRoundResult(result => {
    const { round, snapshot } = result;
    // A round that failed a check is the failed-round state's (W-88); one
    // with nothing to show (no result, not given up, not ended at its receipt,
    // not refused as late, not over) shows none.
    if (
      round.verdict === "failed" ||
      (round.result === undefined &&
        round.givenUp !== true &&
        round.endedAtReceipt !== true &&
        round.seeded?.stage !== "refused" &&
        !roundIsOver(snapshot))
    ) {
      session.resultShown(round.roundId);
      // Its place is free again: the start control may no longer wait.
      publish();
      return;
    }
    waiting.push({
      result: totals.add(overlapResultOf(result), round),
      ...(round.batch === undefined ? {} : { batch: round.batch }),
    });
    // A round of the press shown, with nothing of another waiting, replaces
    // it at once when its running total covers it: a press's rounds do not
    // wait for one another (W-104).
    const sameRun =
      shownBatch !== undefined &&
      waiting.every(entry => entry.batch === shownBatch) &&
      waiting.at(-1)?.result.total !== undefined;
    if (timer !== undefined && sameRun) timers.clearTimeout(timer);
    if (timer === undefined || sameRun) next();
  });
  // A bet sent before the game's `hello`: the Bet control follows the depth
  // as soon as the `hello` fixes it, with no read needed.
  session.onDepth(() => {
    publish();
  });
  session.onEnd(() => {
    if (timer !== undefined) timers.clearTimeout(timer);
    timer = undefined;
  });

  let calls = 0;
  const start: OverlapWiring["start"] = (call, settled, failed) => {
    calls += 1;
    port.calling(true);
    publish();
    call()
      .then(
        read => {
          settled(read);
          return null;
        },
        () => {
          failed();
          return null;
        },
      )
      .finally(() => {
        calls -= 1;
        if (calls === 0) port.calling(false);
        publish();
      });
  };

  const notice = (read: SnapshotRead): SnapshotRead => {
    if (
      !on() ||
      read.kind !== "problem" ||
      read.problem.code !== "ROUND_ACTIVE" ||
      session.inFlight().count === 0
    ) {
      return read;
    }
    const { snapshot: _oldest, ...rest } = read.problem;
    const problem: ProblemInput = rest;
    markRoundsFull(problem);
    return { kind: "problem", problem };
  };

  return Object.freeze({ changed: publish, on, start, notice });
};
