// The control bar (W-57, RFC-005), which changes in place: one line of
// controls in the visual and tab order of the menu, the balance, the bet
// stepper, the status slot, and the start control. The status slot holds the
// status line (its heading, and the multiplier or a result's payout) and a
// cover state's round line; the round receipt (W-59: the round id, its copy
// control, and the verify link once a round has ended, W-39) has a slot of its
// own. Above the bar, over the stage's bottom edge, the alert line (an error
// that does not stop the round) and the note line (what the status heading
// says more of) show their text in full. A slot with nothing to show stays
// empty, its space kept; no control shows disabled for a state that does not
// offer it. When a cover state owns the page's alert region, the bar's error
// is plain text: its icon and styling stay, its `role` and its announcement
// go. The bar itself takes the focus on a click (`tabindex="-1"`): while it
// has it, Space starts a round (Q5), never a cash-out.

import { createBarChrome } from "./bar-chrome.ts";
import { balanceHeld, balanceLook, barParts } from "./bar-parts.ts";
import { markOverflow, spaceStarts } from "./bar-slots.ts";
import { waitingDetail } from "./bar-state.ts";
import { createBetModel } from "./bet-stepper.ts";
import {
  ALERT_HEADING_ID,
  balanceField,
  demoBadge,
  type Builder,
  NOTE_ID,
  type Sections,
  STATUS_HEADING_ID,
} from "./dom.ts";
import type { Localized } from "./messages.ts";
import {
  type AlertContent,
  alertContent,
  alertView,
  keptView,
} from "./state-views.ts";
import type { ViewOptions } from "./view-options.ts";
import { isFinal, type WrapperState } from "./wrapper-state.ts";

export { waitingDetail };

export type BarInput = {
  readonly state: WrapperState;
  readonly options: ViewOptions;
  readonly localized: Localized;
  /** A cover state owns the page's `role="alert"` region (W-57). */
  readonly coverOwnsAlert: boolean;
};

/** What one update of the bar showed, for the focus rules (W-46). */
export type BarShown = {
  readonly error: AlertContent | undefined;
  readonly alertChanged: boolean;
  /** The status line, the controls, or the round line changed. */
  readonly changed: boolean;
  /** The bar shows the round, not a state of the cover. */
  readonly showsRound: boolean;
  readonly statusHeading: HTMLElement | undefined;
  readonly alertHeading: HTMLElement | undefined;
};

export type BarView = {
  readonly element: HTMLElement;
  /** The lobby control of the session-ended state; the stage's cover holds it. */
  readonly relaunch: HTMLElement;
  /** The rounds kept in this browser (W-89); the session-ended cover holds it. */
  readonly kept: HTMLElement;
  readonly show: (input: BarInput) => BarShown;
};

export const createBarView = (
  doc: Document,
  el: Builder,
  section: Sections,
  announce: (text: string) => void,
): BarView => {
  const model = createBetModel();
  const chrome = createBarChrome(doc, el, section, announce);
  const status = el("section", { class: "se-status" });
  const alert = el("div", { class: "se-alert", role: "alert" });
  // The note line (W-57): what the status heading says more of, in full.
  const note = el("div", { class: "se-note", id: NOTE_ID });
  const roundLine = el("div", { class: "se-round" });
  const kept = el("div", { class: "se-kept-slot" });
  // A state on the cover may give a round line after the status line.
  const statusSlot = el("div", { class: "se-status-slot" }, [
    status,
    roundLine,
  ]);
  const balance = el("div", { class: "se-balance" });
  const betSlot = el("div", { class: "se-bet-slot" });
  const controls = el("div", { class: "se-controls" });
  const element = el(
    "div",
    { class: "se-bar", tabindex: "-1", role: "region" },
    [
      // The lines above the bar (W-57), over the stage's bottom edge, their
      // text in full: the alert line, then the note line. First in the bar, as
      // they are seen first.
      el("div", { class: "se-lines" }, [alert, note]),
      el("div", { class: "se-menu-slot" }, [chrome.menu]),
      balance,
      betSlot,
      statusSlot,
      // The round receipt (W-59) in a slot of its own: it keeps one place
      // whatever the status line says.
      el("div", { class: "se-proof-slot" }, [chrome.chip]),
      el("div", { class: "se-start-slot" }, [chrome.turbo, controls]),
    ],
  );
  spaceStarts(element);
  // Whether the session's game is a book game with a return to player: kept
  // while no Snapshot shows, so the bar's height never flips mid-session.
  let hasRtp = false;
  let barKey = "";
  let controlsShown = "";

  /** The alert line: its role first, then its content (W-57). */
  const showAlert = (input: BarInput, error: AlertContent | undefined) => {
    const { options, localized, coverOwnsAlert } = input;
    // When the line takes the page's alert region back from a cover, its
    // error is inserted into an alert region, so it is announced; while a
    // cover owns the region, the plain text never lands in one.
    if (coverOwnsAlert) {
      alert.removeAttribute("role");
    } else {
      alert.setAttribute("role", "alert");
    }
    const changed = section(
      alert,
      JSON.stringify([
        localized.language,
        error,
        coverOwnsAlert,
        options.intents.retry !== undefined,
      ]),
      () =>
        error === undefined
          ? []
          : alertView(
              el,
              doc,
              localized.messages,
              error,
              options,
              coverOwnsAlert,
            ),
    );
    alert.toggleAttribute("data-empty", error === undefined);
    return changed;
  };

  const show = (input: BarInput): BarShown => {
    const { state, options, localized } = input;
    const m = localized.messages;
    const { language } = localized;
    const { snapshot } = state;
    element.setAttribute("aria-label", m["bar.label"]);
    // A state on the cover has no round: its empty slots give way.
    element.toggleAttribute("data-cover", state.blocking !== undefined);
    // The start control keeps its autoplay segment's width for the session
    // when autoplay is offered (book rounds, and the configuration's field).
    element.toggleAttribute(
      "data-autoplay",
      options.autoplay !== undefined &&
        options.intents.autoplay !== undefined &&
        snapshot?.presentation === "playback",
    );

    if (snapshot !== undefined) {
      hasRtp =
        snapshot.presentation === "playback" &&
        snapshot.config.rtp !== undefined;
    }
    element.toggleAttribute("data-rtp", hasRtp);

    const error = alertContent(m, state, options.delegation);
    const alertChanged = showAlert(input, error);

    // A state on the cover that stops the round shows only what W-57's table
    // gives the bar.
    const showsRound =
      state.blocking === undefined &&
      snapshot !== undefined &&
      state.gameIncompatible !== true &&
      !(snapshot.status === "active" && state.check === undefined);
    const detail = waitingDetail(m, state, options);
    const key = JSON.stringify([
      language,
      state.blocking ?? null,
      state.gameIncompatible === true,
      state.revealing ?? null,
      snapshot?.version ?? null,
      snapshot?.status ?? null,
      state.check ?? null,
      options.intents.start !== undefined,
      options.intents.cashOut !== undefined,
      options.intents.checkAgain !== undefined,
      options.intents.copyText !== undefined,
      options.verifyBaseUrl ?? null,
      detail ?? null,
      isFinal(state) ? null : (state.endedRound ?? null),
      state.earlierRound ?? null,
      // The fragments too: a receipt that arrives changes link and download.
      options.evidence
        ?.rounds()
        .map(id => [id, options.evidence?.fragment(id)]) ?? null,
      // A released result of an overlapping round, while it shows (W-100).
      options.overlap?.result?.roundId ?? null,
    ]);
    // A call in flight or a run of autoplay changes the stepper and the start
    // control only (busy), never the status line, whose heading keeps the
    // focus it holds.
    const controlsKey = JSON.stringify([
      [key, options.vertical, options.troubled, state.multiBet],
      options.calling === true,
      // The overlap view: a free bet waits while a round is in flight (W-74,
      // W-100: betBusy), and the places free bound the count of rounds.
      options.overlap ?? null,
      options.autoplay ?? null,
      options.delegation?.holdsStart === true,
      options.freeBet === undefined
        ? null
        : [
            options.freeBet.on,
            options.freeBet.chosen.grantId,
            options.freeBet.grants,
          ],
    ]);
    const changed = key !== barKey;
    if (changed || controlsKey !== controlsShown) {
      barKey = key;
      controlsShown = controlsKey;
      const shown = barParts(
        { el, doc, model, announce },
        input,
        showsRound,
        detail,
      );
      section(status, key, () => shown.status);
      section(betSlot, controlsKey, () => shown.bet);
      section(controls, controlsKey, () => shown.controls);
      section(roundLine, key, () => shown.round);
      section(kept, key, () => keptView(el, m, state, options, announce));
      section(note, key, () => shown.note.map(line => el("p", {}, [line])));
      // The balance shows the latest figure read and derives none (W-34). It
      // beats while a round is in play, and is told as updating, still, after
      // a book round's early result (W-86) and beside a released result of an
      // overlapping round (W-100); a held result shows no figure (W-101). Its
      // look is in its signature: autoplay starting or ending changes it.
      const look = balanceLook(state, options);
      const figure = balanceHeld(state, options)
        ? m["label.balanceUpdating"]
        : snapshot?.bet.balance.formatted;
      const demo = snapshot?.context.mode === "demo";
      balance.toggleAttribute("data-demo", demo);
      section(balance, `${key}|${look}|${figure ?? ""}|${String(demo)}`, () => [
        demo && demoBadge(el, m),
        showsRound &&
          snapshot !== undefined &&
          balanceField(el, m, figure ?? "", look),
      ]);
    }
    note.toggleAttribute("data-empty", !note.hasChildNodes());
    chrome.show(state, options, localized);
    // The slots keep their size whatever they hold (W-57: no state makes the
    // bar grow or shrink), so the check comes after them.
    markOverflow(statusSlot);
    markOverflow(alert);

    const statusHeading =
      status.querySelector<HTMLElement>(`#${STATUS_HEADING_ID}`) ?? undefined;
    if (statusHeading === undefined) {
      status.removeAttribute("aria-labelledby");
    } else {
      status.setAttribute("aria-labelledby", STATUS_HEADING_ID);
    }
    // The note line describes the status heading (W-57).
    if (statusHeading !== undefined && note.hasChildNodes()) {
      const ids = statusHeading.getAttribute("aria-describedby");
      if (ids?.split(" ").includes(NOTE_ID) !== true) {
        statusHeading.setAttribute(
          "aria-describedby",
          ids === null ? NOTE_ID : `${ids} ${NOTE_ID}`,
        );
      }
    }
    return {
      error,
      alertChanged,
      changed,
      showsRound,
      statusHeading,
      alertHeading:
        alert.querySelector<HTMLElement>(`#${ALERT_HEADING_ID}`) ?? undefined,
    };
  };

  return Object.freeze({ element, relaunch: chrome.relaunch, kept, show });
};
