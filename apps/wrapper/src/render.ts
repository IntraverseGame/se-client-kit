// The Wrapper's own UI, rendered into one host element from `WrapperState`
// (W-28 to W-35, W-39 to W-48, W-57, W-58). The DOM is built with
// `createElement` and `textContent` only: no markup string, no inline style or
// script, so every value from the network is text and the Content Security
// Policy holds.
//
// One screen (W-57): the stage (the game frame, kept in place, and the overlay
// over it; stage-view.ts, stage-plan.ts) over one control bar that changes in
// place (bar-view.ts). The frame is `inert` in every state but a playable
// round (W-58).
//
// Accessibility (W-45 to W-48):
//   - a status change is announced through a polite live region (the bar's
//     status line, or the heading of a cover that is not the alert); an error
//     through the page's one `role="alert"` region, the bar's alert line or a
//     cover shown as the alert;
//   - focus follows W-46 (focus-rules.ts);
//   - win, loss, and error carry text and an icon with a text alternative
//     beside the colour;
//   - every control and state has a text label in the session's language.

import { troubleOf } from "./app-extras.ts";
import { limitStopText } from "./bar-state.ts";
import { createBarView } from "./bar-view.ts";
import { createSections, elementBuilder, shortRoundId } from "./dom.ts";
import { createIntoGame, type FocusInput, focusTarget } from "./focus-rules.ts";
import { type Localized, messagesFor } from "./messages.ts";
import { stagePlan } from "./stage-plan.ts";
import { createStageView } from "./stage-view.ts";
import type {
  ChangeCause,
  OverlapResult,
  ViewOptions,
} from "./view-options.ts";
import { isFinal, type WrapperState } from "./wrapper-state.ts";

export type View = {
  readonly root: HTMLElement;
  /**
   * Where the game iframe is mounted (W-37). It is built once and never
   * re-rendered, so the frame survives every update in one place and at one
   * size; it is hidden only in the final states (stage-plan.ts).
   */
  readonly gameHost: HTMLElement;
  /** The control bar, whose reserved height `resize` reports (W-49d). */
  readonly bar: HTMLElement;
  /** The stage, whose minimum height `resize` reports (W-49d). */
  readonly stage: HTMLElement;
  readonly update: (state: WrapperState, cause: ChangeCause) => void;
  /** The player started a round: the frame takes the focus once it is ready. */
  readonly started: () => void;
  /** Stops listening to the page's width (the app is disposed). */
  readonly dispose: () => void;
};

const languageOf = (state: WrapperState): Localized =>
  messagesFor(state.snapshot?.context.language);

/**
 * A released result of an overlapping round (W-100), as the polite region says
 * it, always with its short round id, so two alike in a row are both read: a
 * result as the result of that round; a round given up, ended at its receipt,
 * or refused as late, with its heading, its note, and "Round" and its id, as it
 * has no result to name.
 */
const releasedText = (
  m: Localized["messages"],
  heading: string,
  released: OverlapResult,
): string => {
  const id = shortRoundId(released.roundId);
  const note =
    released.givenUp === true
      ? m["detail.givenUp"]
      : released.endedAtReceipt === true
        ? m["detail.endedAtReceipt"]
        : released.refusedLate === true
          ? m["round.refusedLate"]
          : undefined;
  return note === undefined
    ? `${heading}. ${m["announce.roundResult"]} ${id}`
    : `${heading}. ${note} ${m["announce.round"]} ${id}.`;
};

/** Builds the UI in `host` and returns its updater. */
export const createView = (
  doc: Document,
  host: HTMLElement,
  currentOptions: () => ViewOptions,
): View => {
  const el = elementBuilder(doc);
  const section = createSections(doc);
  const live = el("div", {
    class: "se-visually-hidden",
    "aria-live": "polite",
    "aria-atomic": "true",
  });
  let announced = "";
  const announce = (text: string): void => {
    if (text !== announced) {
      announced = text;
      live.textContent = text;
    }
  };
  const bar = createBarView(doc, el, section, announce);
  const stage = createStageView(doc, el, section, bar.relaunch, bar.kept);
  const main = el("main", { class: "se-main" }, [stage.element, bar.element]);
  const root = el("div", { class: "se-wrapper" }, [main, live]);
  host.replaceChildren(root);
  const intoGame = createIntoGame();
  // Whether a run of autoplay went at the last update (W-46, W-61).
  let running = false;
  // The wallet delegation's registrations announced so far (W-69).
  let linkedSeen = 0;
  // Whether the free-bet switch was on at the last update (W-74).
  let freeOn = false;

  // The controller variants' own controls are only in the page from 62rem
  // (W-104). Below that the bar is W-57's, whole.
  const wide = doc.defaultView?.matchMedia?.("(width >= 62rem)");
  let last: WrapperState | undefined;
  const listening = new AbortController();
  wide?.addEventListener?.(
    "change",
    () => {
      if (last !== undefined) update(last, "poll");
    },
    { signal: listening.signal },
  );

  // oxlint-disable-next-line func-style -- hoisted: the width's listener calls it
  function update(state: WrapperState, cause: ChangeCause): void {
    last = state;
    const given = currentOptions();
    // Loading and the final states show no game to lay a controller out for:
    // the default bar draws only what there is. Any other cover keeps the
    // controller, so a status change never resizes the game's frame.
    const controller =
      (state.blocking === "loading" || isFinal(state)) &&
      state.controller !== "pending"
        ? undefined
        : state.controller;
    const verticalOverlay = controller === "vertical-overlay";
    const options =
      wide?.matches === false
        ? given
        : controller === "vertical" || verticalOverlay
          ? { ...given, vertical: true, troubled: troubleOf(state) }
          : controller === "split"
            ? { ...given, split: true }
            : given;
    const localized = languageOf(state);
    const m = localized.messages;
    root.setAttribute("lang", localized.language);
    const before = doc.activeElement;
    const frameHadFocus = stage.frameHasFocus();
    // A control of the bar that holds the focus (W-46's removed-control rule;
    // a heading is not one).
    const barControl =
      before instanceof HTMLElement &&
      bar.element.contains(before) &&
      !before.classList.contains("se-heading")
        ? before
        : undefined;
    const calling = options.calling === true;
    const plan = stagePlan(m, state, calling);
    const cover =
      plan.overlay.form === "cover" ? plan.overlay.cover : undefined;
    const coverChanged = stage.show(plan, m, localized.language);
    const shown = bar.show({
      state,
      options,
      localized,
      coverOwnsAlert: cover?.alert === true,
    });
    const coverHeading = stage.coverHeading();

    // A frame of a game that draws under the bar spans the stage (RFC-005).
    stage.element.dataset["frame"] =
      state.gameInset === true ? "inset" : "apron";
    // Both vertical placements use the same controls and column styling.
    main.toggleAttribute(
      "data-vertical-overlay",
      verticalOverlay && wide?.matches !== false,
    );
    if (controller === undefined) {
      delete main.dataset["controller"];
    } else {
      main.dataset["controller"] = verticalOverlay ? "vertical" : controller;
    }

    // The polite announcement: the status line's heading, the slow notice, or
    // the heading of a cover that is not the alert. A run of autoplay is
    // announced when it starts and when it stops, and a single round of it is
    // not (W-46, W-61).
    const run = options.autoplay?.run !== undefined;
    if (run !== running) {
      running = run;
      // A run the player's limit stopped says which limit (W-61).
      const limit = options.autoplay?.limitStop;
      announce(
        run
          ? m["autoplay.started"]
          : limit === undefined
            ? m["autoplay.stopped"]
            : limitStopText(m, limit),
      );
    } else if (run) {
      // Nothing more is announced while the run goes.
    } else if (state.slow) {
      announce(m["notice.slow"]);
    } else if (shown.statusHeading?.textContent !== undefined) {
      const heading = shown.statusHeading.textContent;
      const released = options.overlap?.result;
      announce(
        released === undefined ? heading : releasedText(m, heading, released),
      );
    } else if (cover !== undefined && !cover.alert) {
      announce(cover.heading);
    }
    // The free-bet switch turned on or off, politely (W-46, W-74).
    const free = options.freeBet?.on === true;
    if (free !== freeOn) {
      freeOn = free;
      announce(m[free ? "freeBet.on" : "freeBet.off"]);
    }
    // A new registration of the wallet delegation, politely (W-69).
    const linked = options.delegation?.linked ?? linkedSeen;
    if (linked > linkedSeen) {
      linkedSeen = linked;
      announce(m["delegation.linked"]);
    }

    const active = doc.activeElement;
    const input: FocusInput = {
      state,
      cause,
      plan,
      calling,
      cover,
      coverChanged,
      coverHeading,
      bar: shown,
      frameHadFocus,
      barControl,
      focusDropped: active === null || active === doc.body,
    };
    const target = focusTarget(input);
    if (target !== undefined) {
      stage.blurFocusedFrame();
      target.focus();
    }
    intoGame.after(doc, input, stage.frame());
  }

  return Object.freeze({
    root,
    gameHost: stage.gameHost,
    bar: bar.element,
    stage: stage.element,
    update,
    started: intoGame.started,
    dispose: (): void => {
      listening.abort();
    },
  });
};
