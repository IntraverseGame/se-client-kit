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

import { strategyShapeOf } from "./autoplay-strategy.ts";
import type {
  AutoplayDraft,
  AutoplayLimitStop,
  AutoplayView,
} from "./autoplay-view.ts";
import { type GrantsPort, createFreeBets } from "./free-bets.ts";
import type {
  EvidenceView,
  FreeBetView,
  OverlapView,
  SessionSummary,
  SoundView,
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
  readonly running: () => boolean;
  /** The configuration's `stepsAutoplay`: config rounds may autoplay. */
  readonly configure: (stepsAutoplay: boolean) => void;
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
  readonly setSound: (view: SoundView | undefined) => void;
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

export const createAppExtras = (
  now: () => number,
  /** The bar shows what changed (the free-bet switch). */
  changed: () => void,
): AppExtras => {
  const freeBets = createFreeBets(changed);
  // The policy of the latest Snapshot shown; none before one (fail closed).
  let rule: AutoplayPolicy | undefined;
  // Off until the configuration turns it on (D 2026-12-18): as before.
  let stepsAutoplay = false;
  // A config round's run needs a strategy picked from this (RFC-010 D).
  let strategy: AutoplayView["strategy"];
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
  let sound: SoundView | undefined;
  let lastStartAt: number | undefined;
  const autoplayOf = (): AutoplayView | undefined =>
    rule === undefined
      ? undefined
      : {
          counts: rule.counts,
          requireLossLimit: rule.requireLossLimit,
          ...(strategy === undefined ? {} : { strategy }),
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
    running: (): boolean => run !== undefined,
    configure: (on: boolean): void => {
      stepsAutoplay = on;
    },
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
      // The policy is the latest Snapshot's: a later one that removes or
      // changes it takes effect at once (the shell stops a run it no longer
      // allows).
      rule = autoplayPolicyOf(state.snapshot, stepsAutoplay);
      strategy = strategyShapeOf(state.snapshot);
      freeBets.follow(state);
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
    setSound: (view: SoundView | undefined): void => {
      sound = view;
    },
    viewParts: () => {
      const free = freeBets.view();
      const parts = {
        autoplay: autoplayOf(),
        summary: summary(),
        freeBet: free,
        evidence,
        overlap,
        sound,
      };
      return Object.fromEntries(
        Object.entries(parts).filter(([, value]) => value !== undefined),
      );
    },
  });
};
