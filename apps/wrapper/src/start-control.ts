// The start control (W-57's labels, RFC-005 sections 5 and 6): one primary
// button of one width in every state and label, its label centred, no icon at
// rest, and a spinner at its right edge, out of the flow, while the start is in
// flight (`aria-busy`). It reads "Place bet" at `idle` and "Play again" beside
// a result; "Play" beside a result when bets overlap (W-100), where rounds run
// side by side and there is no "again". Its tooltip and `aria-keyshortcuts`
// name the Space shortcut, which works only while the focus is on the bar
// itself (Q5). Its right end is the autoplay segment when the deployment turns
// autoplay on and the session's rounds are book rounds (W-61): its popover
// offers the player's run limits ("Stop if down by", "Stop if up by"; the loss
// limit required where the rule says so) and the rule's counts; during a run it
// shows the count left and stops the run. While the player owes the first pick
// of a steps round, the control's place holds "↑ Make your pick", which is not
// a control and is hidden from assistive technology; the status line says the
// same.

import { autoMode, modeOffered } from "./auto-mode.ts";
import { autoplayContent } from "./autoplay-popover.ts";
import { withCount } from "./bar-messages.ts";
import type { BetModel } from "./bet-stepper.ts";
import type { BarParts, Builder } from "./dom.ts";
import { glyph } from "./icons.ts";
import type { Messages } from "./messages.ts";
import {
  fits,
  offered,
  onRounds,
  placesOf,
  roundsOf,
  totalNodes,
} from "./multi-bet.ts";
import { popover } from "./popover.ts";
import { betBusy, type Intents, type ViewOptions } from "./view-options.ts";

export type StartArgs = {
  readonly el: Builder;
  readonly doc: Document;
  readonly m: Messages;
  readonly model: BetModel;
  readonly intents: Intents;
  readonly options: ViewOptions;
  readonly label: "action.placeBet" | "action.playAgain" | "action.play";
  /** The session's rounds are book rounds: autoplay may be offered. */
  readonly book: boolean;
  /** The balance, for the count of rounds a press starts. */
  readonly balance: Parameters<typeof fits>[1];
};

const AUTOPLAY_REASON_ID = "se-autoplay-reason";
/** The autoplay segment at rest: its popover offers the limits and counts. */
const autoplaySegment = (args: StartArgs): HTMLElement | undefined => {
  const { el, doc, m, model, intents, options } = args;
  const view = options.autoplay;
  const begin = intents.autoplay;
  if (!args.book || view === undefined || begin === undefined) {
    return undefined;
  }
  const button = el(
    "button",
    {
      type: "button",
      class: "se-autoplay",
      "aria-label": m["autoplay.open"],
      "aria-haspopup": "true",
      "data-focus-key": "autoplay",
    },
    [glyph(doc, "loop"), options.split === true && m["autoplay.open"]],
  );
  // Autoplay is balance-paid: it is off while the free-bet switch is on, and
  // says why (W-74). `aria-disabled`, not `disabled`, so it keeps its place in
  // the tab order and its reason is read; it opens nothing.
  if (options.freeBet?.on === true) {
    button.setAttribute("aria-disabled", "true");
    button.setAttribute("aria-describedby", AUTOPLAY_REASON_ID);
    return el("div", { class: "se-autoplay-anchor" }, [
      button,
      el("span", { id: AUTOPLAY_REASON_ID, class: "se-visually-hidden" }, [
        m["autoplay.freeBet"],
      ]),
    ]);
  }
  button.disabled = options.calling === true || model.selected() === undefined;
  const pop = popover(el, doc, {
    className: "se-autoplay-anchor",
    button,
    align: "end",
    content: () =>
      autoplayContent({ el, m, model, begin }, view, () => {
        pop.close();
      }),
  });
  return pop.element;
};

/** The run's stop: the count left and a stop square (W-61). */
const stopSegment = (
  args: StartArgs,
  left: number,
): HTMLButtonElement | undefined => {
  const { el, doc, m, intents } = args;
  const stop = intents.stopAutoplay;
  if (stop === undefined) return undefined;
  const button = el(
    "button",
    {
      type: "button",
      class: "se-autoplay se-autoplay--running",
      "aria-label": `${m["autoplay.stop"]}, ${withCount(m["autoplay.status"], left)}`,
      "data-focus-key": "autoplay-stop",
    },
    [el("span", { "aria-hidden": "true" }, [String(left)]), glyph(doc, "stop")],
  );
  button.addEventListener("click", stop);
  return button;
};

/**
 * The start control, with its autoplay segment when offered; in the vertical
 * controller, with its Manual / Auto switch and the run's settings, parts of
 * their own that the bar places over and under the bet, in place of the segment
 * (W-104, auto-mode.ts).
 */
export const startControl = (
  args: StartArgs,
): Pick<BarParts, "controls" | "autoplay" | "mode" | "settings"> => {
  const { el, doc, m, model, intents, options } = args;
  const view = options.autoplay;
  const run = view?.run;
  const busy = betBusy(options);
  const begin = intents.autoplay;
  const label = el("span", { class: "se-start__label" }, [m[args.label]]);
  // What a press stakes in all, beside the label when it starts more than one
  // round ("Place bet 50.00 EUR" for five of 10.00 EUR); it follows the bet,
  // the chosen count, and the mode: in Auto a press begins a run, one round at
  // a time, so no total.
  const multi = offered(options);
  const times = el("span", { class: "se-start__times" });
  const start = el(
    "button",
    {
      type: "button",
      class: "se-start",
      title: m["start.shortcut"],
      "aria-keyshortcuts": "Space",
      "data-focus-key": "start",
    },
    [
      // The split controller's start is a ringed disc that shows a mark, its
      // label kept as its name (W-104; the stylesheet's).
      options.split === true && glyph(doc, "spin"),
      label,
      times,
      el("span", { class: "se-spinner", "aria-hidden": "true" }),
    ],
  );
  // With the free-bet switch on, the bet is the chosen grant's stake (W-74).
  const free = options.freeBet?.on === true ? options.freeBet : undefined;
  const auto: { on?: () => boolean } = {};
  const rounds = (): number =>
    auto.on?.() === true
      ? 1
      : roundsOf(model, multi, options.troubled === true);
  const showTimes = (): void => {
    const count = rounds();
    const bet = model.selected();
    times.replaceChildren(
      ...(count > 1 && bet !== undefined ? totalNodes(el, bet, count) : []),
    );
    // A refused delegated start holds the next one until the player chooses
    // "Sign again" or "Continue without" (W-71). A count the balance or the
    // free places do not hold yet keeps the control waiting; it is never cut
    // to one that fits (W-104).
    start.disabled =
      (free === undefined &&
        (bet === undefined ||
          !fits(model, args.balance, placesOf(options), count))) ||
      options.delegation?.holdsStart === true;
  };
  const mode =
    view !== undefined && begin !== undefined && modeOffered(options, args.book)
      ? autoMode(
          { el, doc, m, model, begin },
          options,
          view,
          label,
          m[args.label],
          showTimes,
        )
      : undefined;
  if (mode !== undefined) auto.on = mode.auto;
  model.onChange(showTimes, "start");
  onRounds(model, showTimes);
  showTimes();
  // Busy, not removed: the control keeps its place and width (RFC-005).
  start.setAttribute("aria-disabled", String(busy));
  if (busy) start.setAttribute("aria-busy", "true");
  start.addEventListener("click", () => {
    if (busy) return;
    // In Auto the press begins a run of the chosen count (W-104).
    if (mode?.pressed() === true) return;
    if (free !== undefined) {
      intents.start?.(free.chosen.stake, free.chosen.grantId);
      return;
    }
    const bet = model.selected();
    if (bet !== undefined) intents.start?.(bet, undefined, rounds());
  });
  // The switch takes the segment's place at rest; a run keeps its stop.
  const resting = mode === undefined ? autoplaySegment(args) : undefined;
  const segment = run === undefined ? resting : stopSegment(args, run.left);
  const separate = options.split === true && segment !== undefined;
  const group = el(
    "div",
    {
      class: "se-start-group",
      ...(segment === undefined || separate ? {} : { "data-autoplay": "" }),
    },
    [start, !separate && segment],
  );
  return {
    controls: [group],
    ...(mode === undefined
      ? {}
      : { mode: [mode.switch], settings: [mode.settings] }),
    ...(separate ? { autoplay: segment } : {}),
  };
};

/**
 * What holds the start control's place while the player owes the first pick:
 * text, not a control, read as it is shown (RFC-005 section 5); its arrow is
 * decoration.
 */
export const pickPrompt = (
  el: Builder,
  doc: Document,
  m: Messages,
): HTMLElement =>
  el("div", { class: "se-pick-prompt" }, [
    glyph(doc, "up"),
    m["start.pickPrompt"],
  ]);

/**
 * What holds the start control's place while a round is prepared or played with
 * nothing to press (W-57): disabled and busy, in the same slot; `marked`, with
 * the split controller's mark (W-104).
 */
export const lockedStart = (
  el: Builder,
  doc: Document,
  label: string,
  marked: boolean,
): HTMLElement => {
  const start = el(
    "button",
    { type: "button", class: "se-start", "aria-busy": "true" },
    [
      marked && glyph(doc, "spin"),
      el("span", { class: "se-start__label" }, [label]),
      el("span", { class: "se-spinner", "aria-hidden": "true" }),
    ],
  );
  start.disabled = true;
  return el("div", { class: "se-start-group" }, [start]);
};
