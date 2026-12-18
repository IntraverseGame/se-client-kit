// The vertical controller's number of rounds (W-104, ADR-023; decided by the
// human, 2026-12-18): a game whose `hello` offers several rounds from one
// press (`multiBet`) gets a row of its counts under the bet. One press of the
// start control then starts that many rounds of the chosen bet, each its own
// start (W-22, W-100). The row's label is the Wrapper's own word for the
// game's unit, from a closed list: the game supplies a name, never the text.
// Only the counts the session's depth holds are offered. A count the balance
// does not cover is disabled, by a `bigint` comparison in base units (W-34);
// the row shows the count and the bet, and the start control the total the
// press stakes, multiplied in base units (start-control.ts; decided by the
// human, 2026-12-18). The chosen count is kept in memory for the page only.

import { withCount } from "./bar-messages.ts";
import type { BetModel } from "./bet-stepper.ts";
import type { MultiOffer } from "./column-options.ts";
import type { Builder } from "./dom.ts";
import type { Messages } from "./messages.ts";
import { type AmountParts, amountParts, amountText } from "./round-amounts.ts";
import type { ShownAmount } from "./round-input.ts";
import type { ViewOptions } from "./view-options.ts";

/** The units the Wrapper has a word for; any other name reads "Rounds". */
const UNITS = ["rounds", "balls", "spins", "drops", "cards", "bets"] as const;
type Unit = (typeof UNITS)[number];

const isUnit = (name: string): name is Unit =>
  (UNITS as readonly string[]).includes(name);

/** The Wrapper's word for the game's unit. */
export const unitLabel = (m: Messages, unit: string): string =>
  m[`multi.${isUnit(unit) ? unit : "rounds"}`];

/**
 * The offer as a session of `depth` can honour it: the counts it holds, when at
 * least two are left; none otherwise.
 */
export const offerWithin = (
  offer: MultiOffer | undefined,
  depth: number,
): MultiOffer | undefined => {
  const within = offer?.counts.filter(count => count <= depth) ?? [];
  // One round is always on offer: the least a press starts.
  const counts = within[0] === 1 ? within : [1, ...within];
  return offer === undefined || counts.length < 2
    ? undefined
    : { unit: offer.unit, counts };
};

/**
 * The offer the bar shows: in the vertical controller, within the session's
 * depth, and not while the free-bet switch is on (a free bet starts one round,
 * W-74).
 */
export const offered = (options: ViewOptions): MultiOffer | undefined =>
  options.vertical === true && options.freeBet?.on !== true
    ? offerWithin(options.multi, options.overlap?.depth ?? 1)
    : undefined;

/** Whether `balance` covers `count` rounds of `bet`, in base units (W-34). */
export const covers = (
  balance: ShownAmount,
  bet: ShownAmount,
  count: number,
): boolean => {
  if (balance.unit !== bet.unit) return false;
  try {
    return BigInt(balance.value) >= BigInt(bet.value) * BigInt(count);
  } catch {
    return false;
  }
};

// The count each bar's player chose, by the bar's bet model, and who is told
// of a choice (the start control's label).
const chosen = new WeakMap<BetModel, number>();
const told = new WeakMap<BetModel, () => void>();

/** `listener` is told when the player chooses a count; a later one replaces it. */
export const onRounds = (model: BetModel, listener: () => void): void => {
  told.set(model, listener);
};

/**
 * The places a press may take: those no round in flight holds, as the overlap
 * view counts them, and one while trouble shows.
 */
export const placesOf = (options: ViewOptions): number =>
  options.troubled === true ? 1 : (options.overlap?.places ?? 1);

/**
 * The count a press starts now: the chosen one when the offer has it, the
 * balance covers it, and that many places are free, else the highest offered
 * count below it for which all three hold, else 1.
 */
export const roundsOf = (
  model: BetModel,
  offer: MultiOffer | undefined,
  balance: ShownAmount,
  places: number,
): number => {
  const bet = model.selected();
  if (offer === undefined || bet === undefined) return 1;
  const wanted = chosen.get(model) ?? 1;
  return (
    offer.counts.findLast(
      count =>
        count <= wanted && count <= places && covers(balance, bet, count),
    ) ?? 1
  );
};

/**
 * The row: the unit's label and, beside it, the count and the bet ("5 × 1.00
 * EUR") over the counts, the one a press starts pressed. `changed` is told
 * after a choice. It follows the bet as the stepper moves.
 */
export const multiSelector = (
  el: Builder,
  m: Messages,
  model: BetModel,
  offer: MultiOffer,
  balance: ShownAmount,
  locked: boolean,
  places: number,
): HTMLElement => {
  const label = unitLabel(m, offer.unit);
  const times = el("span", { class: "se-multi__times" });
  const choices = offer.counts.map(count => {
    const choice = el(
      "button",
      {
        type: "button",
        class: "se-count",
        "aria-label": `${String(count)} ${label}`,
        "data-focus-key": `multi-${String(count)}`,
      },
      [String(count)],
    );
    choice.addEventListener("click", () => {
      chosen.set(model, count);
      show();
      told.get(model)?.();
    });
    return [count, choice] as const;
  });
  // oxlint-disable-next-line func-style -- hoisted: the choices call it before it is defined
  function show(): void {
    const bet = model.selected();
    const now = roundsOf(model, offer, balance, places);
    for (const [count, choice] of choices) {
      choice.setAttribute("aria-pressed", String(count === now));
      // One round is never disabled here: the start control's own rules
      // decide it. A higher count needs the balance and the free places.
      choice.disabled =
        locked ||
        bet === undefined ||
        (count > 1 && (count > places || !covers(balance, bet, count)));
    }
    times.textContent =
      bet === undefined
        ? ""
        : withCount(m["multi.times"], now).replace("{bet}", () =>
            amountText(bet),
          );
  }
  model.onChange(show, "multi");
  show();
  return el("div", { class: "se-multi" }, [
    el("div", { class: "se-multi__head" }, [
      el("span", { class: "se-label", id: "se-multi-label" }, [label]),
      times,
    ]),
    el(
      "div",
      {
        class: "se-multi__counts",
        role: "group",
        "aria-labelledby": "se-multi-label",
      },
      choices.map(([, choice]) => choice),
    ),
  ]);
};

/**
 * What `count` rounds of `bet` stake in all (the start control, W-104; decided
 * by the human, 2026-12-18): `bet.value` times `count` as `bigint` base units,
 * shown with as many fraction digits as the bet's own figure shows. Those
 * digits are cut, never rounded: the total of a bet the figure shows exactly is
 * itself exact. The code is the bet's. `undefined` when `value` is not base
 * units.
 */
export const totalParts = (
  bet: Pick<ShownAmount, "value" | "decimals" | "formatted" | "unit">,
  count: number,
): AmountParts | undefined => {
  if (!/^\d+$/u.test(bet.value) || !Number.isSafeInteger(count) || count < 0) {
    return undefined;
  }
  const { figure, code } = amountParts(bet);
  const shownFraction = /[.,](\d+)$/u.exec(figure)?.[1]?.length ?? 0;
  const digits = (BigInt(bet.value) * BigInt(count))
    .toString()
    .padStart(bet.decimals + 1, "0");
  const whole = digits.slice(0, digits.length - bet.decimals);
  const fraction = digits
    .slice(digits.length - bet.decimals)
    .slice(0, Math.min(shownFraction, bet.decimals));
  const point = /,\d+$/u.test(figure) ? "," : ".";
  return {
    figure: fraction === "" ? whole : `${whole}${point}${fraction}`,
    code,
  };
};
