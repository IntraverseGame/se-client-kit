// The autoplay dialog a granted game's `autoplay` request opens (W-111): the
// policy's counts with the game's number preselected, the armed stake every
// round bets, the player's loss and win limits (W-61's fields, read by
// autoplay-limits.ts), "Stop on any win", and for config rounds the strategy
// the player picks (autoplay-strategy.ts, RFC-010 D; the game never names
// one). Start carries W-106's press guard; it is a modal
// `<dialog>` (hud-dialogs.ts), so the frame is inert while it is open.

import { parseLimit } from "./autoplay-limits.ts";
import { stopOnWinField, strategyFields } from "./autoplay-strategy.ts";
import type {
  AutoplayAnswer,
  AutoplayLimits,
  StrategyShape,
} from "./autoplay-view.ts";
import { withCount } from "./bar-messages.ts";
import { type Builder, button, elementBuilder } from "./dom.ts";
import { createModal, GUARDED } from "./hud-dialogs.ts";
import type { Messages } from "./messages.ts";
import type { Timers } from "./timers.ts";
import type { VisibilityWatch } from "./visibility-watch.ts";

/** A game's request, as the dialog prefills it (W-111). */
export type AutoplaySuggestion = {
  readonly counts: readonly number[];
  readonly rounds: number;
  readonly requireLossLimit: boolean;
  /** The armed stake: the bet of every round of the run. */
  readonly stake: { readonly formatted: string; readonly decimals: number };
  /**
   * Base units. A loss limit is never preselected above the default the bar's
   * own popover would preselect: none while optional, so the game's (any limit
   * is stricter) fills the field; while required, the bar preselects no value
   * (the player types one), so the field starts empty and the game's suggestion
   * cannot meet the rule for the player (W-111).
   */
  readonly lossLimit?: string;
  readonly winLimit?: string;
  /** The request's `stopOnWin`: "Stop on any win" checked. */
  readonly stopOnWin: boolean;
  /** Config rounds: the run needs the player's strategy. */
  readonly strategy?: StrategyShape;
};

export type AutoplayDialog = {
  readonly element: HTMLDialogElement;
  readonly isOpen: () => boolean;
  readonly close: () => void;
  /**
   * Opens the dialog prefilled with `suggestion`; its Start calls `begin` with
   * the player's count and limits. `started` once a run began, `cancelled` when
   * it closed otherwise.
   */
  readonly ask: (
    m: Messages,
    language: string,
    suggestion: AutoplaySuggestion,
    begin: (count: number, limits: AutoplayLimits) => AutoplayAnswer,
  ) => Promise<"started" | "cancelled">;
};

const AUTOPLAY_HEADING_ID = "se-hud-autoplay-heading";

/** Base units as display text, with `decimals` fractional digits. */
const displayOf = (units: string, decimals: number): string => {
  if (decimals === 0) return units;
  const padded = units.padStart(decimals + 1, "0");
  const whole = padded.slice(0, -decimals);
  const fraction = padded.slice(-decimals).replace(/0+$/u, "");
  return fraction === "" ? whole : `${whole}.${fraction}`;
};

/** A limit field: its label over its input. */
const limitField = (
  el: Builder,
  id: string,
  label: string,
  value: string,
  required: boolean,
  hint: string,
): { readonly element: HTMLElement; readonly input: HTMLInputElement } => {
  const input = el("input", {
    id,
    type: "text",
    inputmode: "decimal",
    autocomplete: "off",
    spellcheck: "false",
    "aria-describedby": "se-hud-autoplay-note",
    ...(required ? { "aria-required": "true" } : { placeholder: hint }),
  });
  input.value = value;
  return {
    element: el("div", { class: "se-limit" }, [
      el("label", { for: id }, [label]),
      el("div", { class: "se-limit__box" }, [input]),
    ]),
    input,
  };
};

/** W-111's dialog: the run a game suggested, which the player starts. */
export const createAutoplayDialog = (
  doc: Document,
  timers: Timers,
  watch?: VisibilityWatch,
): AutoplayDialog => {
  const el = elementBuilder(doc);
  const modal = createModal<"started" | "cancelled">(
    doc,
    timers,
    "se-hud-autoplay",
    AUTOPLAY_HEADING_ID,
    watch,
  );
  return {
    element: modal.element,
    isOpen: modal.isOpen,
    close: modal.close,
    ask: (m, language, suggestion, begin) => {
      let cancel: HTMLElement | undefined;
      const { decimals } = suggestion.stake;
      return modal.open(
        (go, guarded) => {
          const name = "se-hud-autoplay-count";
          const radios = suggestion.counts.map(count => {
            const radio = el("input", {
              type: "radio",
              name,
              id: `${name}-${count}`,
              value: String(count),
            });
            radio.checked = count === suggestion.rounds;
            return radio;
          });
          const loss = limitField(
            el,
            "se-hud-autoplay-loss",
            m["autoplay.lossLabel"],
            suggestion.lossLimit === undefined || suggestion.requireLossLimit
              ? ""
              : displayOf(suggestion.lossLimit, decimals),
            suggestion.requireLossLimit,
            m["autoplay.noLimit"],
          );
          const win = limitField(
            el,
            "se-hud-autoplay-win",
            m["autoplay.winLabel"],
            suggestion.winLimit === undefined
              ? ""
              : displayOf(suggestion.winLimit, decimals),
            false,
            m["autoplay.noLimit"],
          );
          const note = el("p", {
            id: "se-hud-autoplay-note",
            class: "se-limits__note",
            role: "status",
          });
          const flag = (field: HTMLInputElement, text: string): void => {
            for (const each of [loss.input, win.input]) {
              each.toggleAttribute("aria-invalid", each === field);
            }
            note.textContent = text;
            field.focus();
          };
          const read = (
            input: HTMLInputElement,
          ): { units?: string } | undefined => {
            const typed = parseLimit(input.value, decimals);
            if (typed.ok)
              return typed.units === undefined ? {} : { units: typed.units };
            flag(
              input,
              typed.reason === "precision"
                ? decimals === 0
                  ? m["autoplay.limitWhole"]
                  : withCount(m["autoplay.limitPrecision"], decimals)
                : m["autoplay.limitInvalid"],
            );
            return undefined;
          };
          cancel = button(el, m["hud.cancel"], "hud-autoplay-cancel", () => {
            go("cancelled");
          });
          const start = button(
            el,
            m["hud.autoplayStart"],
            "hud-autoplay-start",
            () => {
              if (!guarded()) return;
              const lossRead = read(loss.input);
              const winRead = lossRead && read(win.input);
              if (lossRead === undefined || winRead === undefined) return;
              const checked = radios.find(radio => radio.checked);
              const count = Number(checked?.value ?? suggestion.rounds);
              const limits: AutoplayLimits = {
                ...(lossRead.units === undefined
                  ? {}
                  : { lossLimit: lossRead.units }),
                ...(winRead.units === undefined
                  ? {}
                  : { winLimit: winRead.units }),
                ...(stopOnWin.input.checked ? { stopOnWin: true } : {}),
                ...(strategy === undefined
                  ? {}
                  : { strategy: strategy.read() }),
              };
              const answer = begin(count, limits);
              if (answer === "begun") go("started");
              else if (answer === "loss-limit-required")
                flag(loss.input, m["autoplay.lossRequired"]);
              else if (answer === "loss-limit-below-bet")
                flag(loss.input, m["autoplay.lossBelowBet"]);
              else go("cancelled");
            },
          );
          start.classList.add("se-button--primary");
          start.setAttribute(GUARDED, "");
          const stopOnWin = stopOnWinField(
            el,
            m,
            "se-hud-autoplay-win-stop",
            suggestion.stopOnWin,
            () => {},
          );
          const strategy =
            suggestion.strategy === undefined
              ? undefined
              : strategyFields(
                  el,
                  m,
                  suggestion.strategy,
                  "se-hud-autoplay",
                  {},
                  () => {},
                );
          return [
            el("h2", { id: AUTOPLAY_HEADING_ID, class: "se-dialog__title" }, [
              m["autoplay.heading"],
            ]),
            el("p", {}, [m["hud.autoplayIntro"]]),
            el("fieldset", { class: "se-hud-autoplay__counts" }, [
              el("legend", {}, [m["autoplay.rounds"]]),
              ...radios.map(radio =>
                el("label", { class: "se-hud-autoplay__count" }, [
                  radio,
                  el("span", {}, [radio.value]),
                ]),
              ),
            ]),
            el("p", { class: "se-hud-autoplay__stake" }, [
              el("span", {}, [m["hud.autoplayStake"]]),
              " ",
              el("span", { class: "se-hud-autoplay__amount" }, [
                suggestion.stake.formatted,
              ]),
            ]),
            el("div", { class: "se-limits" }, [
              loss.element,
              win.element,
              el("p", { class: "se-limits__hint" }, [
                suggestion.requireLossLimit
                  ? m["autoplay.limitsHintRequired"]
                  : m["autoplay.limitsHint"],
              ]),
              note,
            ]),
            stopOnWin.element,
            ...(strategy === undefined ? [] : [strategy.element]),
            el(
              "div",
              { class: "se-dialog__actions se-dialog__actions--fill" },
              [cancel, start],
            ),
          ];
        },
        "cancelled",
        () => cancel ?? modal.element,
        language,
      );
    },
  };
};
