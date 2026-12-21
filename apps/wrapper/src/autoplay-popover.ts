// The autoplay popover's content (W-61): a title; the player's run limits,
// "Stop if down by" and "Stop if up by", side by side, each a labelled field
// read in display units of the bet's currency (shown in the field) and sent in
// base units (autoplay-limits.ts), with the loss limit required where the
// session's rule says so; then the "Rounds" group of the rule's counts, each of
// which begins a run; the stop note last. A field to fix is marked `aria-invalid`, takes
// the focus, and the note (a status) says why; nothing is sent. The fields'
// text is kept in memory for the session only.

import { parseLimit } from "./autoplay-limits.ts";
import { withCount } from "./bar-messages.ts";
import type { BetModel } from "./bet-stepper.ts";
import type { Builder } from "./dom.ts";
import type { Messages } from "./messages.ts";
import type { ShownAmount } from "./round-input.ts";
import type { AutoplayLimits, AutoplayView, Intents } from "./view-options.ts";

/** What the popover's content is built from. */
export type PopoverArgs = {
  readonly el: Builder;
  readonly m: Messages;
  readonly model: BetModel;
  /** The session's begin of a run (W-61). */
  readonly begin: NonNullable<Intents["autoplay"]>;
};

const LOSS_ID = "se-autoplay-loss";
const WIN_ID = "se-autoplay-win";
const LIMITS_HINT_ID = "se-autoplay-limits-hint";
const LIMITS_NOTE_ID = "se-autoplay-limits-note";
const ROUNDS_ID = "se-autoplay-rounds";

type LimitField = {
  readonly element: HTMLElement;
  readonly input: HTMLInputElement;
  readonly label: string;
};

/**
 * One limit field: its label, its input, and the bet's currency as a suffix
 * inside it, which also describes the input. An optional field reads "No limit"
 * while empty, and a visually hidden description says so: a placeholder is no
 * description, and it goes once the player types.
 */
const limitField = (
  args: PopoverArgs,
  id: string,
  label: string,
  value: string,
  required: boolean,
  unit: string,
): LimitField => {
  const { el, m } = args;
  const unitId = `${id}-unit`;
  const emptyId = `${id}-empty`;
  const described = [
    ...(unit === "" ? [] : [unitId]),
    ...(required ? [] : [emptyId]),
    LIMITS_HINT_ID,
    LIMITS_NOTE_ID,
  ];
  const input = el("input", {
    id,
    // Kept focused when the controls are drawn again (dom.ts).
    "data-focus-key": id,
    type: "text",
    inputmode: "decimal",
    autocomplete: "off",
    spellcheck: "false",
    "aria-describedby": described.join(" "),
    ...(required
      ? { "aria-required": "true" }
      : { placeholder: m["autoplay.noLimit"] }),
  });
  input.value = value;
  const element = el("div", { class: "se-limit" }, [
    el("label", { for: id }, [label]),
    el("div", { class: "se-limit__box" }, [
      input,
      ...(unit === ""
        ? []
        : [el("span", { id: unitId, class: "se-limit__unit" }, [unit])]),
    ]),
    ...(required
      ? []
      : [
          el("span", { id: emptyId, class: "se-visually-hidden" }, [
            m["autoplay.emptyNoLimit"],
          ]),
        ]),
  ]);
  return { element, input, label };
};

/**
 * Reads the limit fields for `bet`'s currency: the limits in base units, or the
 * field to fix and why, shown in the note (W-61). Nothing is rounded.
 */
const readLimits = (
  m: Messages,
  bet: ShownAmount,
  loss: LimitField,
  win: LimitField,
  required: boolean,
):
  | { readonly ok: true; readonly limits: AutoplayLimits }
  | {
      readonly ok: false;
      readonly field: LimitField;
      readonly text: string;
    } => {
  const limits: { lossLimit?: string; winLimit?: string } = {};
  for (const [field, key] of [
    [loss, "lossLimit"],
    [win, "winLimit"],
  ] as const) {
    const read = parseLimit(field.input.value, bet.decimals);
    if (!read.ok) {
      let text = m["autoplay.limitInvalid"];
      if (read.reason === "precision") {
        text =
          bet.decimals === 0
            ? m["autoplay.limitWhole"]
            : withCount(m["autoplay.limitPrecision"], bet.decimals);
      }
      return { ok: false, field, text };
    }
    if (read.units !== undefined) limits[key] = read.units;
  }
  if (required && limits.lossLimit === undefined) {
    return { ok: false, field: loss, text: m["autoplay.lossRequired"] };
  }
  return { ok: true, limits };
};

/** The run's limit fields, and the begin of a run that reads them (W-61). */
export type AutoplayForm = {
  /** The limit fields, their hint, and their note. */
  readonly limits: HTMLElement;
  /**
   * Begins a run of `count` rounds; false, with the field to fix flagged and
   * nothing sent, when the limits do not read or the session refuses them.
   */
  readonly begin: (count: number) => boolean;
};

export const autoplayForm = (
  args: PopoverArgs,
  view: AutoplayView,
): AutoplayForm => {
  const { el, m, model } = args;
  const required = view.requireLossLimit;
  const kept = view.draft();
  // The unit is shown only when a bet is chosen.
  const unit = model.selected()?.unit ?? "";
  const loss = limitField(
    args,
    LOSS_ID,
    m["autoplay.lossLabel"],
    kept.loss,
    required,
    unit,
  );
  const win = limitField(
    args,
    WIN_ID,
    m["autoplay.winLabel"],
    kept.win,
    false,
    unit,
  );
  const keep = (): void => {
    view.keepDraft({
      ...view.draft(),
      loss: loss.input.value,
      win: win.input.value,
    });
  };
  const note = el("p", {
    id: LIMITS_NOTE_ID,
    class: "se-limits__note",
    role: "status",
  });
  const flag = (field: LimitField | undefined, text: string): void => {
    for (const each of [loss, win]) {
      if (each === field) each.input.setAttribute("aria-invalid", "true");
      else each.input.removeAttribute("aria-invalid");
    }
    note.textContent = field === undefined ? text : `${field.label}: ${text}`;
    // The field to fix takes the focus (W-46).
    field?.input.focus();
  };
  for (const field of [loss, win]) {
    field.input.addEventListener("input", keep);
  }
  const hint = required
    ? m["autoplay.limitsHintRequired"]
    : m["autoplay.limitsHint"];
  const begin = (count: number): boolean => {
    const bet = model.selected();
    if (bet === undefined) return false;
    const read = readLimits(m, bet, loss, win, required);
    if (!read.ok) {
      flag(read.field, read.text);
      return false;
    }
    keep();
    const answer = args.begin(count, bet, read.limits);
    if (answer === "loss-limit-required") {
      flag(loss, m["autoplay.lossRequired"]);
      return false;
    }
    if (answer === "loss-limit-below-bet") {
      flag(loss, m["autoplay.lossBelowBet"]);
      return false;
    }
    return true;
  };
  return {
    limits: el("div", { class: "se-limits" }, [
      loss.element,
      win.element,
      el("p", { id: LIMITS_HINT_ID, class: "se-limits__hint" }, [hint]),
      note,
    ]),
    begin,
  };
};

/** The "Rounds" group: its label, then one control for each count. */
export const countsGroup = (
  { el, m }: Pick<PopoverArgs, "el" | "m">,
  choices: readonly HTMLElement[],
): HTMLElement =>
  el(
    "div",
    { class: "se-counts", role: "group", "aria-labelledby": ROUNDS_ID },
    [
      el("div", { id: ROUNDS_ID, class: "se-counts__label" }, [
        m["autoplay.rounds"],
      ]),
      ...choices,
    ],
  );

/** The popover's limit fields, its note, and the counts that begin a run. */
export const autoplayContent = (
  args: PopoverArgs,
  view: AutoplayView,
  close: () => void,
): HTMLElement[] => {
  const { el, m } = args;
  const form = autoplayForm(args, view);
  return [
    el("h2", { class: "se-popover__title se-autoplay-title" }, [
      m["autoplay.heading"],
    ]),
    form.limits,
    countsGroup(
      args,
      view.counts.map(count => {
        const choice = el(
          "button",
          {
            type: "button",
            class: "se-count",
            "aria-label": `${count} ${m["autoplay.count"]}`,
          },
          [String(count)],
        );
        choice.addEventListener("click", () => {
          if (form.begin(count)) close();
        });
        return choice;
      }),
    ),
    el("p", { class: "se-autoplay-note" }, [m["autoplay.hint"]]),
  ];
};
