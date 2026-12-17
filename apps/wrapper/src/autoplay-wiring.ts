// The Wrapper's wiring of the shell's autoplay (W-61): the run's state shown
// by the bar, with the player's limit that stopped it, if one did; the run
// stopped when the page is hidden (Q3: a run never continues unattended); and
// the begin intent, which takes a count only from the session's rule, at its
// interval, and begins no run without a loss limit where the rule requires one.

import type { PlaySession } from "@intraverse/se-client-shell";

import type {
  AutoplayAnswer,
  AutoplayLimitStop,
  AutoplayLimits,
} from "./autoplay-view.ts";
import type { ShownAmount } from "./round-input.ts";
import type { WrapperApp } from "./wrapper-app.ts";

/** The stops the note line names: what the player set (W-61). */
const LIMIT_STOPS: Readonly<Record<string, AutoplayLimitStop>> = {
  "loss-limit": "loss-limit",
  "win-limit": "win-limit",
  win: "win",
  "not-legal": "not-legal",
};

/** Shows the shell's run, and stops it when the page is hidden. */
export const followAutoplay = (
  app: WrapperApp,
  doc: Document,
  session: PlaySession,
): void => {
  // The run counts as a call in flight for the lobby and the deposit (W-49f).
  session.onAutoplay(state => {
    const limit =
      state.kind === "stopped" ? LIMIT_STOPS[state.reason] : undefined;
    app.autoplayRun(
      state.kind === "running" ? { left: state.left } : undefined,
      limit,
    );
  });
  doc.addEventListener("visibilitychange", () => {
    if (doc.visibilityState === "hidden") session.stopAutoplay("hidden");
  });
};

/** The begin intent of the autoplay popover. */
export const autoplayIntent =
  (
    app: WrapperApp,
    session: PlaySession,
    betOf: (bet: ShownAmount) => Parameters<PlaySession["autoplay"]>[0]["bet"],
  ) =>
  (count: number, bet: ShownAmount, limits: AutoplayLimits): AutoplayAnswer => {
    // Only a count the session's rule offers, at its interval.
    const rule = app.autoplayRule(count);
    if (rule === undefined) return "refused";
    // The rule may require a loss limit: no run begins without one.
    if (rule.requireLossLimit && limits.lossLimit === undefined) {
      return "loss-limit-required";
    }
    const begun = session.autoplay({
      count,
      bet: betOf(bet),
      minIntervalMs: rule.minIntervalMs,
      ...limits,
    });
    if (begun.ok) return "begun";
    if (begun.refusal === "loss-limit") return "loss-limit-below-bet";
    app.accept({ kind: "refused" }, "player");
    return "refused";
  };
