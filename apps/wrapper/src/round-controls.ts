// The round's controls in the bar (W-31, W-57, RFC-005 sections 2 and 5):
// the next bet (the stepper and the start control), the cash-out control in the start
// control's place, and whether the player owes the first pick. Money is the
// Snapshot's `formatted`; never an amount the Wrapper computed (W-34).

import { lockedMode, modeOffered } from "./auto-mode.ts";
import { type BetModel, betStepper } from "./bet-stepper.ts";
import { type BarParts, button, type Builder } from "./dom.ts";
import { fixedBet, freeBetControl } from "./free-bet-control.ts";
import type { Localized } from "./messages.ts";
import { multiSelector, offered, placesOf } from "./multi-bet.ts";
import {
  amountNodes,
  formatMultiplier,
  shownCashOutValue,
} from "./round-amounts.ts";
import type { RoundCheck, SnapshotInput } from "./round-input.ts";
import { lockedStart, startControl } from "./start-control.ts";
import { betBusy, type Intents, type ViewOptions } from "./view-options.ts";

/** What the round view needs of the bar: the bet's choice and the options. */
export type BarContext = {
  readonly model: BetModel;
  readonly options: ViewOptions;
  /**
   * The game is revealing the shown result (W-38, the `reveal` capability): the
   * bar holds the result until the reveal ends, its next bet busy (W-101).
   */
  readonly revealing?: boolean;
};

/**
 * The next bet (W-31): the stepper, preset to `defaultBet`, and the start
 * control ("Place bet" at `idle`, "Play again" beside a result, W-57; "Play"
 * beside a result when bets overlap, W-100).
 */
export const nextBet = (
  el: Builder,
  doc: Document,
  m: Localized["messages"],
  snapshot: SnapshotInput,
  intents: Intents,
  bar: BarContext,
  label: "action.placeBet" | "action.playAgain" = snapshot.status === "idle"
    ? "action.placeBet"
    : "action.playAgain",
): Pick<BarParts, "bet" | "controls" | "autoplay" | "mode" | "settings"> => {
  bar.model.sync(snapshot.bet);
  const busy = betBusy(bar.options);
  // Use "Play" for book rounds in split and beside an overlapping result.
  const book = snapshot.presentation === "playback";
  const shown =
    (bar.options.split === true && book) ||
    (label === "action.playAgain" && bar.options.overlap !== undefined)
      ? "action.play"
      : label;
  const free = bar.options.freeBet;
  const multi = offered(bar.options);
  return {
    // The free-bet switch beside the stepper; on, the grant's stake replaces
    // the stepper (W-74).
    bet: [
      free?.on === true
        ? fixedBet(el, m, free)
        : betStepper(el, doc, m, bar.model, busy),
      free !== undefined && freeBetControl(el, m, free, busy),
      // The game's counts of rounds, in the vertical controller.
      multi !== undefined &&
        multiSelector(
          el,
          m,
          bar.model,
          multi,
          snapshot.bet.balance,
          busy,
          placesOf(bar.options),
        ),
    ],
    ...(intents.start === undefined
      ? { controls: [] }
      : startControl({
          el,
          doc,
          m,
          model: bar.model,
          intents,
          options: bar.options,
          label: shown,
          book,
          balance: snapshot.bet.balance,
        })),
  };
};

/**
 * The next bet's place while a round is in play (W-57): the stepper locked on
 * the round's stake and "Place bet" disabled and busy, so no slot empties. The
 * stake is the Snapshot's own `formatted` of the amount the round staked, found
 * by value, never one the Wrapper formatted (W-34); "–" when none of the
 * Snapshot's amounts is it.
 */
export const lockedBet = (
  el: Builder,
  doc: Document,
  m: Localized["messages"],
  snapshot: SnapshotInput,
  stake: RoundCheck["bet"],
  bar: BarContext,
): Pick<BarParts, "bet" | "controls" | "mode"> => {
  const { bet } = snapshot;
  const shown = [
    bet.defaultBet,
    bet.minBet,
    bet.maxBet,
    ...bet.suggestedBets,
  ].find(a => a.value === stake?.value && a.unit === stake.unit);
  bar.model.sync(bet);
  const free = bar.options.freeBet;
  const view = bar.options.autoplay;
  return {
    bet: [
      free?.on === true
        ? fixedBet(el, m, free)
        : betStepper(el, doc, m, bar.model, true, shown ?? "–"),
      free !== undefined && freeBetControl(el, m, free, true),
    ],
    // The vertical controller's mode switch keeps its row, locked (W-104).
    mode: [
      view !== undefined &&
        modeOffered(bar.options, snapshot.presentation === "playback") &&
        lockedMode(el, doc, m, view, bar.options.freeBet?.on === true),
    ],
    controls: [
      lockedStart(
        el,
        doc,
        m[
          bar.options.split === true && snapshot.presentation === "playback"
            ? "action.play"
            : "action.placeBet"
        ],
        bar.options.split === true,
      ),
    ],
  };
};

/**
 * The cash-out control (W-24, W-57): "Cash out" with the Snapshot's
 * `cashOutValue` as `formatted` beside it when the Snapshot carries one (what
 * cashing out now credits, computed by the server), else with the Snapshot's
 * multiplier as a display value. Never an amount the Wrapper computed (W-34).
 * It takes the start control's place and width (RFC-005 section 5).
 */
export const cashOutButton = (
  el: Builder,
  localized: Localized,
  snapshot: SnapshotInput,
  cashOut: () => void,
): HTMLButtonElement => {
  const control = button(
    el,
    localized.messages["action.cashOut"],
    "cash-out",
    cashOut,
  );
  control.classList.add("se-start");
  const value = shownCashOutValue(snapshot);
  const shown =
    value === undefined
      ? snapshot.currentMultiplier === undefined
        ? undefined
        : [formatMultiplier(localized.language, snapshot.currentMultiplier)]
      : amountNodes(el, value);
  if (shown !== undefined) {
    control.append(" ", el("span", { class: "se-button__value" }, shown));
  }
  return control;
};

/**
 * Whether the player owes a pick in a playable steps round: it is ready, the
 * shell offers no cash-out, and nothing is pending (RFC-005 section 5).
 */
export const owesPick = (
  snapshot: SnapshotInput,
  check: RoundCheck | undefined,
): boolean =>
  snapshot.presentation === "steps" &&
  check?.verdict === "ready" &&
  !check.cashOutOffered &&
  !check.outOfSync &&
  check.pending === undefined &&
  check.unconfirmed === undefined;
