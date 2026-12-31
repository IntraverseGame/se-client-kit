// What the Wrapper app keeps for the bar of RFC-005 besides the round's state:
// the run of autoplay the shell reports (W-61), shown with the operator's
// autoplay policy the latest validated Snapshot states (`context.autoplay`, read
// by the shell's `autoplayPolicyOf`: its counts, its interval, and whether a
// loss limit is required; none, autoplay off), the limit that stopped the last
// run, and the limit fields' text; and the session
// summary of the menu (RFC-005 section 8: the time
// since the session opened and the rounds played), kept in memory only, never
// stored, logged, or sent. Under autoplay the player's start of the run is the
// act for every round of it, so each round's id and link replace the last
// one's with no new act (W-40, W-61).

import {
  type AutoplayPolicy,
  autoplayPolicyOf,
} from "@intraverse/se-client-shell";

// The bar's place and its wait for the game's `hello` (W-104), passed on from
// here so the app's module takes them with its other extras.
export { createHelloWait, helloWait } from "./game-controller.ts";

import { type GrantsPort, createFreeBets } from "./free-bets.ts";
import { markBar, markPress } from "./play-marks.ts";
import { createGameSound, type GameSound } from "./play-settings.ts";
import type { Timers } from "./timers.ts";
import type {
  AutoplayDraft,
  AutoplayLimitStop,
  AutoplayView,
  EvidenceView,
  FreeBetView,
  Intents,
  OverlapView,
  SessionSummary,
  ViewOptions,
} from "./view-options.ts";
import { leaveEndedRound, type WrapperState } from "./wrapper-state.ts";

export type AppExtras = {
  /** The run, and the limit that stopped it, if one did. */
  readonly setRun: (
    run: { readonly left: number } | undefined,
    limitStop?: AutoplayLimitStop,
  ) => void;
  /**
   * The player pressed "Play": whether the start goes on. With overlapping book
   * rounds (W-100) a press within `START_THROTTLE_MS` of the last start that
   * went on is dropped, never queued; otherwise it goes on, and the last run's
   * limit stop is cleared.
   */
  readonly admitStart: () => boolean;
  /**
   * A press that starts `count` rounds of `bet`: `start` now, then up to `count -
   * 1` times more, `START_THROTTLE_MS` apart, each counted as a start that went
   * on, so no two bets leave closer than the throttle. Never more than the
   * places the overlap view leaves free, and none while trouble shows
   * (`troubleOf`): such a press starts one round. The starts of a press of
   * several rounds share one label (`batch`), so their results add up (W-104).
   * The starts still to come are dropped, never sent, as soon as the state
   * shows trouble or a typed error that was not showing at the press
   * (`follow`), a run of autoplay goes, or the app is disposed.
   */
  readonly press: (
    timers: Pick<Timers, "setTimeout" | "clearTimeout">,
    start: NonNullable<Intents["start"]>,
    bet: Parameters<NonNullable<Intents["start"]>>[0],
    grantId: string | undefined,
    count: number | undefined,
  ) => void;
  /** Drops the starts still to come of a press of several rounds. */
  readonly stop: () => void;
  readonly running: () => boolean;
  /** The policy's interval and loss-limit gate, for a count it offers only. */
  readonly rule: (
    count: number,
  ) => Pick<AutoplayPolicy, "minIntervalMs" | "requireLossLimit"> | undefined;
  /** The session opened: its summary counts from now, and its grants are read. */
  readonly opened: (readGrants?: GrantsPort) => void;
  /** The free-bet switch, while the player has a usable grant (W-74). */
  readonly freeBet: () => FreeBetView | undefined;
  /**
   * Keeps the summary's rounds, leaves a run's last round (W-40), reads the
   * grants again after a round ends or a free-bet start is refused (W-74), and
   * reads the autoplay policy from the Snapshot shown (W-61).
   */
  readonly follow: (state: WrapperState) => WrapperState;
  /** The bar's autoplay view, while the latest Snapshot's policy turns it on. */
  readonly autoplay: () => AutoplayView | undefined;
  readonly summary: () => (() => SessionSummary) | undefined;
  /** The tab's kept evidence, for the verify links (W-98). */
  readonly setEvidence: (view: EvidenceView) => void;
  /** The tab's kept evidence, if set. */
  readonly evidence: () => EvidenceView | undefined;
  /** Overlapping book rounds (W-100), or none. */
  readonly setOverlap: (view: OverlapView | undefined) => void;
  /** The `sound` capability's state (ADR-020). */
  readonly sound: GameSound;
  /** What the bar shows beside the round, as the view's options hold it. */
  readonly viewParts: () => Pick<
    ViewOptions,
    "autoplay" | "summary" | "freeBet" | "evidence" | "overlap" | "sound"
  >;
};

/**
 * With overlapping book rounds, the least time between two starts the player
 * makes (W-100): a press sooner than this after the last bet that went is
 * dropped. A rate limit, not a debounce.
 */
export const START_THROTTLE_MS = 80;

/**
 * Trouble in which a press starts one round only, and which ends a press of
 * several: a blocking state, a refused request, a request with no response, or
 * the browser offline.
 */
export const troubleOf = (state: WrapperState): boolean =>
  state.blocking !== undefined ||
  state.refused === true ||
  state.connectionProblem ||
  state.offline;

export const createAppExtras = (
  now: () => number,
  /** The bar shows what changed (the free-bet switch, the Sound switch). */
  changed: () => void,
): AppExtras => {
  const freeBets = createFreeBets(changed);
  const sound = createGameSound(changed);
  // The policy of the latest Snapshot shown; none before one (fail closed).
  let rule: AutoplayPolicy | undefined;
  let run: { readonly left: number } | undefined;
  let limitStop: AutoplayLimitStop | undefined;
  let draft: AutoplayDraft = Object.freeze({ loss: "", win: "" });
  const keepDraft = (next: AutoplayDraft): void => {
    draft = Object.freeze({ ...next });
  };
  let openedAt: number | undefined;
  const played = new Set<string>();
  let evidence: EvidenceView | undefined;
  let overlap: OverlapView | undefined;
  let lastStartAt: number | undefined;
  // A press of several rounds: drops its starts still to come.
  const pending: unknown[] = [];
  let clearPending: ((handle: unknown) => void) | undefined;
  // Whether the press's starts still to come were dropped.
  let stopped = true;
  // The presses so far: each press of several rounds is labelled by its own.
  let presses = 0;
  const stopBurst = (): void => {
    stopped = true;
    for (const handle of pending.splice(0)) clearPending?.(handle);
  };
  // The state as `follow` last saw it: a press made while trouble shows
  // starts one round, and the typed error showing at a press is not news.
  let troubled = true;
  let shownProblem: WrapperState["problem"];
  let pressProblem: WrapperState["problem"];
  const autoplayOf = (): AutoplayView | undefined =>
    rule === undefined
      ? undefined
      : {
          counts: rule.counts,
          requireLossLimit: rule.requireLossLimit,
          ...(run === undefined ? {} : { run }),
          ...(limitStop === undefined ? {} : { limitStop }),
          draft: () => draft,
          keepDraft,
        };
  const summary = (): (() => SessionSummary) | undefined => {
    const started = openedAt;
    return started === undefined
      ? undefined
      : () => ({
          minutes: Math.max(0, Math.floor((now() - started) / 60_000)),
          rounds: played.size,
        });
  };
  return Object.freeze({
    setRun: (
      next: { readonly left: number } | undefined,
      stop?: AutoplayLimitStop,
    ): void => {
      run = next;
      // A run plays one round at a time: it ends a press of several rounds.
      if (next !== undefined) stopBurst();
      // A run that goes clears the last one's stop; a stop names its limit.
      limitStop = next === undefined ? stop : undefined;
    },
    admitStart: (): boolean => {
      if (overlap !== undefined) {
        const at = now();
        if (lastStartAt !== undefined && at - lastStartAt < START_THROTTLE_MS) {
          return false;
        }
        lastStartAt = at;
      }
      limitStop = undefined;
      return true;
    },
    press: (timers, start, bet, grantId, count = 1): void => {
      markPress();
      stopBurst();
      clearPending = handle => {
        timers.clearTimeout(handle);
      };
      pressProblem = shownProblem;
      const most = troubled ? 1 : Math.min(count, overlap?.places ?? 1);
      presses += 1;
      const batch = most > 1 ? `press-${String(presses)}` : undefined;
      start(bet, grantId, undefined, batch);
      let left = most - 1;
      // Each start is timed from the one before it, as it actually left, so a
      // late timer never sends two closer than the throttle; a stop between
      // them (`follow`, at the start's answer) ends the chain.
      const next = (): void => {
        pending.shift();
        lastStartAt = now();
        start(bet, grantId, undefined, batch);
        left -= 1;
        if (left > 0 && pending.length === 0 && !stopped) {
          pending.push(timers.setTimeout(next, START_THROTTLE_MS));
        }
      };
      stopped = false;
      if (left > 0) pending.push(timers.setTimeout(next, START_THROTTLE_MS));
    },
    stop: stopBurst,
    running: (): boolean => run !== undefined,
    rule: (count: number) =>
      rule?.counts.includes(count) === true
        ? {
            minIntervalMs: rule.minIntervalMs,
            requireLossLimit: rule.requireLossLimit,
          }
        : undefined,
    opened: (readGrants?: GrantsPort): void => {
      openedAt = now();
      freeBets.open(readGrants);
    },
    freeBet: freeBets.view,
    follow: (state: WrapperState): WrapperState => {
      // A press of several rounds ends at the first trouble: its
      // starts still to come are never sent. It only ever begins from a
      // state with no trouble but, at most, an older typed error, so any
      // trouble now, or a typed error that is not that one, is new.
      troubled = troubleOf(state);
      shownProblem = state.problem;
      if (
        troubled ||
        run !== undefined ||
        (shownProblem !== undefined && shownProblem !== pressProblem)
      ) {
        stopBurst();
      }
      // The policy is the latest Snapshot's: a later one that removes or
      // changes it takes effect at once (the shell stops a run it no longer
      // allows).
      rule = autoplayPolicyOf(state.snapshot);
      freeBets.follow(state);
      markBar(state.snapshot);
      const shown = state.snapshot?.roundId;
      const last = state.endedRound?.roundId;
      const next =
        run !== undefined &&
        last !== undefined &&
        shown !== undefined &&
        shown !== last
          ? leaveEndedRound(state, last)
          : state;
      if (next.endedRound !== undefined) played.add(next.endedRound.roundId);
      return next;
    },
    autoplay: autoplayOf,
    summary,
    setEvidence: (view: EvidenceView): void => {
      evidence = view;
    },
    evidence: () => evidence,
    setOverlap: (view: OverlapView | undefined): void => {
      overlap = view;
    },
    sound,
    viewParts: () => {
      const free = freeBets.view();
      const parts = {
        autoplay: autoplayOf(),
        summary: summary(),
        freeBet: free,
        evidence,
        overlap,
        sound: sound.view(),
      };
      return Object.fromEntries(
        Object.entries(parts).filter(([, value]) => value !== undefined),
      );
    },
  });
};
