// Sections of the bar's menu (bar-menu.ts): "This session" (RFC-005 section 8:
// the time since the session opened and the rounds played, no amount: Q4); the
// Sound switch of a `sound` game (W-57, RFC-012, ADR-020), which flips the
// player's choice and leaves the menu open, or the line that replaces it; and
// the round rules (W-99).

import { withCount } from "./bar-messages.ts";
import type { Builder } from "./dom.ts";
import type { Messages } from "./messages.ts";
import type { SessionSummary, SoundView } from "./view-options.ts";

const minutesText = (m: Messages, minutes: number): string =>
  minutes < 1 ? m["menu.underMinute"] : withCount(m["menu.minutes"], minutes);

/** "This session": the time and the rounds, kept in memory only. */
export const sessionItem = (
  el: Builder,
  m: Messages,
  summary: SessionSummary,
): HTMLElement =>
  el("section", { class: "se-session" }, [
    el("h2", { class: "se-popover__title" }, [m["menu.session"]]),
    el("p", { class: "se-session__stats" }, [
      el("span", {}, [`${m["menu.time"]}: ${minutesText(m, summary.minutes)}`]),
      el("span", {}, [`${m["menu.rounds"]}: ${summary.rounds}`]),
    ]),
  ]);

/**
 * The Sound switch (`role="switch"`, `aria-checked` the player's choice, not
 * "audible now"), with the Turbo switch's track; "Tap the game" under it while
 * the game reports its audio blocked; the plain line in its place where no
 * press can unlock the game's audio.
 */
export const soundItem = (
  el: Builder,
  m: Messages,
  view: SoundView,
): HTMLElement => {
  const notice = view.notice();
  if (notice === "unavailable") {
    return el("p", { class: "se-sound" }, [m["sound.unavailable"]]);
  }
  const on = view.on();
  const toggle = el(
    "button",
    {
      type: "button",
      role: "switch",
      class: "se-sound__switch",
      "aria-checked": String(on),
      "data-focus-key": "sound",
    },
    [
      el("span", {}, [m["sound.label"]]),
      el("span", { class: "se-switch-track", "aria-hidden": "true" }, [
        el("i", { class: "se-switch-thumb" }),
      ]),
    ],
  );
  toggle.addEventListener("click", () => {
    view.set(!on);
  });
  return el("div", { class: "se-sound" }, [
    toggle,
    notice === "blocked" &&
      el("p", { class: "se-sound__note", role: "status" }, [
        m["sound.blocked"],
      ]),
  ]);
};

/** The round rules, reachable before the first bet (W-99). */
export const rulesItem = (el: Builder, m: Messages): HTMLElement =>
  el("section", { class: "se-rules" }, [
    el("h2", { class: "se-popover__title" }, [m["rules.title"]]),
    el("p", {}, [m["rules.start"]]),
    el("p", {}, [m["rules.reload"]]),
    el("p", {}, [m["rules.paying"]]),
  ]);
