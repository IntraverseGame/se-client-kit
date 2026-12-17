// The autoplay strategy of a run of config rounds (W-61, RFC-010 section D,
// ADR-027), and "Stop on any win" for every run: the fields the bar's popover
// and a granted game's autoplay dialog (W-111) share. The player picks the
// option taken at each step ("Random", by default, or "Always option n", up to
// the steps' smallest option count) and when to cash out ("After step k", or
// "Never", which plays every step); the shell holds the strategy for the run
// and signs from it. Nothing here reads the game's state beyond the validated
// Snapshot, and the game never sees the strategy.

import type { AutoplayStrategy } from "@intraverse/se-client-shell";

import type { AutoplayDraft, StrategyShape } from "./autoplay-view.ts";
import { withCount } from "./bar-messages.ts";
import type { Builder } from "./dom.ts";
import type { Messages } from "./messages.ts";
import type { SnapshotInput } from "./round-input.ts";

/**
 * The config rounds' shape, or none for book rounds, which list no steps. Of
 * the steps only their option counts are read (W-54).
 */
export const strategyShapeOf = (
  snapshot: SnapshotInput | undefined,
): StrategyShape | undefined => {
  const steps = snapshot?.config.steps;
  if (steps === undefined || steps.length === 0) return undefined;
  let options = Number.POSITIVE_INFINITY;
  for (const step of steps) options = Math.min(options, step.optionCount);
  return { options, steps: steps.length };
};

const RANDOM = "random";

export type StrategyFields = {
  readonly element: HTMLElement;
  /** The picked strategy, as the shell takes it. */
  readonly read: () => AutoplayStrategy;
  /** The fields' choice, for the popover's draft. */
  readonly draft: () => Pick<AutoplayDraft, "pick" | "cashOut">;
};

/** A labelled native select of `choices` (`[value, text]`). */
const select = (
  el: Builder,
  id: string,
  label: string,
  choices: readonly (readonly [string, string])[],
  value: string | undefined,
): { readonly element: HTMLElement; readonly input: HTMLSelectElement } => {
  const input = el(
    "select",
    { id, class: "se-strategy__select" },
    choices.map(([key, text]) => el("option", { value: key }, [text])),
  );
  if (value !== undefined && choices.some(([key]) => key === value)) {
    input.value = value;
  }
  return {
    element: el("div", { class: "se-strategy__field" }, [
      el("label", { for: id }, [label]),
      input,
    ]),
    input,
  };
};

/**
 * The strategy's two fields, side by side: the option at each step, and the
 * cash-out step. `id` prefixes their ids; `draft` restores the last choice.
 */
export const strategyFields = (
  el: Builder,
  m: Messages,
  shape: StrategyShape,
  id: string,
  draft: Pick<AutoplayDraft, "pick" | "cashOut">,
  onChange: () => void,
): StrategyFields => {
  const pick = select(
    el,
    `${id}-pick`,
    m["autoplay.eachStep"],
    [
      [RANDOM, m["autoplay.random"]],
      ...Array.from(
        { length: shape.options },
        (_, index) =>
          [String(index), withCount(m["autoplay.option"], index + 1)] as const,
      ),
    ],
    draft.pick,
  );
  // Cashing out after the last step is playing every step: "Never".
  const cashOut = select(
    el,
    `${id}-cash-out`,
    m["autoplay.cashOut"],
    [
      ...Array.from(
        { length: shape.steps - 1 },
        (_, index) =>
          [
            String(index + 1),
            withCount(m["autoplay.cashOutAfter"], index + 1),
          ] as const,
      ),
      [String(shape.steps), m["autoplay.cashOutNever"]],
    ],
    draft.cashOut,
  );
  for (const field of [pick.input, cashOut.input]) {
    field.addEventListener("change", onChange);
  }
  return {
    element: el("div", { class: "se-strategy" }, [
      pick.element,
      cashOut.element,
    ]),
    read: () => ({
      option:
        pick.input.value === RANDOM
          ? { kind: "random" }
          : { kind: "fixed", option: Number(pick.input.value) },
      cashOutStep: Number(cashOut.input.value),
    }),
    draft: () => ({ pick: pick.input.value, cashOut: cashOut.input.value }),
  };
};

/** "Stop on any win": a checkbox under the limits. */
export const stopOnWinField = (
  el: Builder,
  m: Messages,
  id: string,
  checked: boolean,
  onChange: () => void,
): { readonly element: HTMLElement; readonly input: HTMLInputElement } => {
  const input = el("input", { type: "checkbox", id });
  input.checked = checked;
  input.addEventListener("change", onChange);
  return {
    element: el("label", { class: "se-autoplay-check" }, [
      input,
      el("span", {}, [m["autoplay.stopOnWin"]]),
    ]),
    input,
  };
};
