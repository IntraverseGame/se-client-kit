// What the Wrapper app keeps for the bar of RFC-005 besides the round's state:
// the run of autoplay the shell reports (W-61), shown with the rule of the
// session's operator (its counts, and whether a loss limit is required), the
// limit that stopped the last run, and the limit fields' text; and the session
// summary of the menu (RFC-005 section 8: the time
// since the session opened and the rounds played), kept in memory only, never
// stored, logged, or sent. Under autoplay the player's start of the run is the
// act for every round of it, so each round's id and link replace the last
// one's with no new act (W-40, W-61).

import {
  type AutoplayConfig,
  type AutoplayRule,
  effectiveAutoplay,
} from "./autoplay-config.ts";
import { type GrantsPort, createFreeBets } from "./free-bets.ts";
import type {
  AutoplayDraft,
  AutoplayLimitStop,
  AutoplayView,
  EvidenceView,
  FreeBetView,
  SessionSummary,
  ViewOptions,
} from "./view-options.ts";
import { leaveEndedRound, type WrapperState } from "./wrapper-state.ts";

export type AppExtras = {
  readonly configure: (autoplay: AutoplayConfig | undefined) => void;
  /**
   * The gate established the session's operator (or none, standalone): its rule
   * applies. Until then no autoplay is offered (W-61).
   */
  readonly operatorKnown: (origin: string | undefined) => void;
  /** The run, and the limit that stopped it, if one did. */
  readonly setRun: (
    run: { readonly left: number } | undefined,
    limitStop?: AutoplayLimitStop,
  ) => void;
  /** The player started a round: the last run's limit stop is cleared. */
  readonly started: () => void;
  readonly running: () => boolean;
  /** The rule's interval and loss-limit gate, for a count it offers only. */
  readonly rule: (
    count: number,
  ) => Pick<AutoplayRule, "minIntervalMs" | "requireLossLimit"> | undefined;
  /** The session opened: its summary counts from now, and its grants are read. */
  readonly opened: (readGrants?: GrantsPort) => void;
  /** The free-bet switch, while the player has a usable grant (W-74). */
  readonly freeBet: () => FreeBetView | undefined;
  /**
   * Keeps the summary's rounds, leaves a run's last round (W-40), and reads the
   * grants again after a round ends or a free-bet start is refused (W-74).
   */
  readonly follow: (state: WrapperState) => WrapperState;
  /** The bar's autoplay view, when the configuration turns autoplay on. */
  readonly autoplay: () => AutoplayView | undefined;
  readonly summary: () => (() => SessionSummary) | undefined;
  /** The tab's kept evidence, for the verify links (W-98). */
  readonly setEvidence: (view: EvidenceView) => void;
  /** What the bar shows beside the round, as the view's options hold it. */
  readonly viewParts: () => Pick<
    ViewOptions,
    "autoplay" | "summary" | "freeBet" | "evidence"
  >;
};

export const createAppExtras = (
  now: () => number,
  /** The bar shows what changed (the free-bet switch). */
  changed: () => void,
): AppExtras => {
  const freeBets = createFreeBets(changed);
  let config: AutoplayConfig | undefined;
  // The rule of the session's operator, once the gate established it.
  let operator: { readonly origin: string | undefined } | undefined;
  let rule: AutoplayRule | undefined;
  let run: { readonly left: number } | undefined;
  let limitStop: AutoplayLimitStop | undefined;
  let draft: AutoplayDraft = Object.freeze({ loss: "", win: "" });
  const resolve = (): void => {
    rule =
      operator === undefined
        ? undefined
        : effectiveAutoplay(config, operator.origin);
  };
  const keepDraft = (next: AutoplayDraft): void => {
    draft = Object.freeze({ loss: next.loss, win: next.win });
  };
  let openedAt: number | undefined;
  const played = new Set<string>();
  let evidence: EvidenceView | undefined;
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
    configure: (autoplay: AutoplayConfig | undefined): void => {
      config = autoplay;
      resolve();
    },
    operatorKnown: (origin: string | undefined): void => {
      operator = { origin };
      resolve();
    },
    setRun: (
      next: { readonly left: number } | undefined,
      stop?: AutoplayLimitStop,
    ): void => {
      run = next;
      // A run that goes clears the last one's stop; a stop names its limit.
      limitStop = next === undefined ? stop : undefined;
    },
    started: (): void => {
      limitStop = undefined;
    },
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
    viewParts: () => {
      const free = freeBets.view();
      const parts = {
        autoplay: autoplayOf(),
        summary: summary(),
        freeBet: free,
        evidence,
      };
      return Object.fromEntries(
        Object.entries(parts).filter(([, value]) => value !== undefined),
      );
    },
  });
};
