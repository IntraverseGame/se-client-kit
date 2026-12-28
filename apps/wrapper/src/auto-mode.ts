// The vertical controller's Manual / Auto switch (W-104, W-61): where autoplay
// is offered, the column's start control has two modes in place of the bar's
// autoplay segment and its popover. In Manual it places one bet. In Auto the
// run's settings show in the column (the limit fields, then the rule's counts,
// one of them chosen) and the start control reads "Start autoplay" and begins
// a run of the chosen count. The mode and the count are kept in memory with
// the limit fields' text, for the session only. The switch keeps its row in
// every state: it is locked while a round is in play or a run goes, and Auto is
// off, and says why, while the free-bet switch is on (W-74).

import {
  autoplayForm,
  countsGroup,
  type PopoverArgs,
} from "./autoplay-popover.ts";
import type { Builder } from "./dom.ts";
import { glyph, icon } from "./icons.ts";
import type { Messages } from "./messages.ts";
import type { AutoplayView, ViewOptions } from "./view-options.ts";

const FREE_REASON_ID = "se-mode-reason";
const HINT_ID = "se-autoplay-hint";

/** Whether the vertical controller offers the switch (W-104). */
export const modeOffered = (options: ViewOptions, book: boolean): boolean =>
  options.vertical === true &&
  book &&
  options.autoplay !== undefined &&
  options.intents.autoplay !== undefined;

type Switch = {
  readonly element: HTMLElement;
  readonly manual: HTMLButtonElement;
  readonly auto: HTMLButtonElement;
};

const modeSwitch = (el: Builder, doc: Document, m: Messages): Switch => {
  const option = (key: string, children: readonly (Node | string)[]) =>
    el(
      "button",
      { type: "button", class: "se-mode__option", "data-focus-key": key },
      children,
    );
  const manual = option("mode-manual", [m["autoplay.manual"]]);
  const auto = option("mode-auto", [glyph(doc, "loop"), m["autoplay.auto"]]);
  return {
    element: el(
      "div",
      { class: "se-mode", role: "group", "aria-label": m["autoplay.mode"] },
      [manual, auto],
    ),
    manual,
    auto,
  };
};

const press = (parts: Switch, auto: boolean): void => {
  parts.manual.setAttribute("aria-pressed", String(!auto));
  parts.auto.setAttribute("aria-pressed", String(auto));
};

/**
 * The switch while nothing can be chosen (a round in play): both options
 * disabled, showing the mode the player left, or Manual while the free-bet
 * switch is on (`free`, W-74).
 */
export const lockedMode = (
  el: Builder,
  doc: Document,
  m: Messages,
  view: AutoplayView,
  free: boolean,
): HTMLElement => {
  const parts = modeSwitch(el, doc, m);
  press(parts, view.run !== undefined || (view.draft().auto === true && !free));
  parts.manual.disabled = true;
  parts.auto.disabled = true;
  return parts.element;
};

export type AutoMode = {
  /** The switch: the column places it over the bet (W-104). */
  readonly switch: HTMLElement;
  /**
   * The run's settings (hidden in Manual): the column places them under the
   * bet.
   */
  readonly settings: HTMLElement;
  /** The start control was pressed: true when Auto took the press. */
  readonly pressed: () => boolean;
  /** Whether the switch is on Auto now. */
  readonly auto: () => boolean;
};

/**
 * The switch and the run's settings for a start control whose label is `label`,
 * reading `manualLabel` in Manual.
 */
export const autoMode = (
  args: PopoverArgs & { readonly doc: Document },
  options: ViewOptions,
  view: AutoplayView,
  label: HTMLElement,
  manualLabel: string,
  /** Told after the mode changed. */
  changed: () => void,
): AutoMode => {
  const { el, doc, m } = args;
  const running = view.run !== undefined;
  const free = options.freeBet?.on === true;
  const kept = view.draft();
  let auto = running || (kept.auto === true && !free);
  let count =
    kept.count !== undefined && view.counts.includes(kept.count)
      ? kept.count
      : view.counts[0];
  const parts = modeSwitch(el, doc, m);
  const form = autoplayForm(args, view);
  const choices = view.counts.map(each => {
    const choice = el(
      "button",
      {
        type: "button",
        class: "se-count",
        "aria-label": `${each} ${m["autoplay.count"]}`,
        "data-focus-key": `mode-count-${String(each)}`,
      },
      [String(each)],
    );
    choice.addEventListener("click", () => {
      count = each;
      show();
    });
    return [each, choice] as const;
  });
  // The stop conditions on hover or focus, beside the rounds' label: in the
  // column a paragraph of them cost several rows.
  const tip = el("span", { class: "se-autoplay-tip" }, [
    el(
      "button",
      {
        type: "button",
        class: "se-autoplay-tip__button",
        "aria-describedby": HINT_ID,
      },
      [icon(doc, "info", m["autoplay.heading"])],
    ),
    el(
      "span",
      { id: HINT_ID, role: "tooltip", class: "se-autoplay-tip__text" },
      [m["autoplay.hint"]],
    ),
  ]);
  const counts = countsGroup(
    args,
    choices.map(([, choice]) => choice),
  );
  // Beside the group, not in it: the group's buttons are the counts alone.
  const panel = el("div", { class: "se-auto-panel" }, [
    form.limits,
    el("div", { class: "se-autoplay-rounds" }, [tip, counts]),
  ]);
  // oxlint-disable-next-line func-style -- hoisted: the choices call it before it is defined
  function show(): void {
    press(parts, auto);
    // The settings give way while a run goes: its stop is in the start control.
    panel.hidden = !auto || running;
    // While a run goes the start control reads as it does in the bar.
    label.textContent = auto && !running ? m["autoplay.start"] : manualLabel;
    for (const [each, choice] of choices) {
      choice.setAttribute("aria-pressed", String(each === count));
    }
    // The mode the player left is kept while the free-bet switch holds the
    // switch on Manual (W-74), and while a run holds it on Auto.
    view.keepDraft({
      ...view.draft(),
      ...(free || running ? {} : { auto }),
      ...(count === undefined ? {} : { count }),
    });
    changed();
  }
  // Locked while a round is in play: a run, a start call, or an overlapping
  // round in flight, whose next bet stays open in Manual (W-100, W-104).
  const locked =
    running ||
    options.calling === true ||
    options.overlap?.fullForFree === true;
  parts.manual.disabled = locked;
  parts.auto.disabled = locked;
  if (free && !locked) {
    // Autoplay is balance-paid: off while the free-bet switch is on (W-74).
    parts.auto.setAttribute("aria-disabled", "true");
    parts.auto.setAttribute("aria-describedby", FREE_REASON_ID);
    parts.element.append(
      el("span", { id: FREE_REASON_ID, class: "se-visually-hidden" }, [
        m["autoplay.freeBet"],
      ]),
    );
  }
  parts.manual.addEventListener("click", () => {
    auto = false;
    show();
  });
  parts.auto.addEventListener("click", () => {
    if (free) return;
    auto = true;
    show();
  });
  show();
  return {
    switch: parts.element,
    settings: panel,
    pressed: (): boolean => {
      if (!auto) return false;
      if (count !== undefined) form.begin(count);
      return true;
    },
    auto: (): boolean => auto,
  };
};
