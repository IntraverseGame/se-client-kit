// What several rounds of one bet stake in all, for the start control, and what
// the rounds of one press paid in all, for its result (W-104): `bigint` base
// units, written as the amounts' own figures write their digits, never a JS
// number and never rounded (W-34).

import { type AmountParts, amountParts } from "./round-amounts.ts";
import type { ShownAmount } from "./round-input.ts";

/**
 * How a figure writes its digits: its group mark, its point, and how many
 * fraction digits it shows.
 */
type FigureFormat = {
  readonly group: string;
  readonly point: string;
  readonly fraction: number;
};

// A figure is digits and the marks a locale writes between them: "." or "," as
// its point, or a group mark (",", ".", a space, an apostrophe).
const FIGURE_TEXT = /^\d[\d.,\u00A0\u202F '’]*\d$|^\d$/u;

/**
 * `figure` read as `head` (grouped digits) then `fraction` digits after
 * `point`.
 */
const readAs = (
  head: string,
  point: string,
  fraction: number,
): FigureFormat | undefined => {
  const group = /^\d{1,3}(\D)\d{3}/u.exec(head)?.[1] ?? "";
  const grouped =
    group === ""
      ? /^\d+$/u.test(head)
      : head
          .split(group)
          .every((part, at) =>
            at === 0 ? /^\d{1,3}$/u.test(part) : /^\d{3}$/u.test(part),
          );
  return grouped ? { group, point, fraction } : undefined;
};

/**
 * The ways `figure` may write a number of `decimals` fraction digits: plain
 * grouped digits, its last mark the point when that mark is "." or ",", appears
 * once, and has at most `decimals` digits after it ("1,000.00", "1.000,00",
 * "0.10"), or a group mark ("1,000"). A lone mark with three digits after it is
 * both ("1,000 ETH" at 18 decimals): the bet's value decides (`totalParts`).
 * None for a figure that is not plain grouped digits (an exponent, a word, a
 * sign).
 */
const figureFormats = (figure: string, decimals: number): FigureFormat[] => {
  if (!FIGURE_TEXT.test(figure)) return [];
  const [, mark = "", tail = ""] = /(\D)(\d+)$/u.exec(figure) ?? [];
  const pointed =
    (mark === "." || mark === ",") &&
    tail.length <= decimals &&
    figure.split(mark).length === 2
      ? readAs(figure.slice(0, -tail.length - 1), mark, tail.length)
      : undefined;
  return [pointed, readAs(figure, ".", 0)].filter(
    (format): format is FigureFormat => format !== undefined,
  );
};

/** `units` base units of `decimals` written in `format`, fraction digits cut. */
const written = (
  units: bigint,
  decimals: number,
  format: FigureFormat,
): string => {
  const digits = units.toString().padStart(decimals + 1, "0");
  const whole = digits
    .slice(0, digits.length - decimals)
    .replaceAll(/\B(?=(?:\d{3})+$)/gu, format.group);
  const fraction = digits
    .slice(digits.length - decimals)
    .slice(0, Math.min(format.fraction, decimals));
  return fraction === "" ? whole : `${whole}${format.point}${fraction}`;
};

/**
 * What `count` rounds of `bet` stake in all (the start control, W-104):
 * `bet.value` times `count` as `bigint` base units, written as the bet's own
 * figure writes its digits: its group mark, its point, and as many fraction
 * digits as it shows. The reading used is the one that writes `bet.value` back
 * as its figure exactly, so the figure agrees with the value and the digits cut
 * are zero: nothing is rounded. The code is the bet's. `undefined`, and no
 * total shows, when `value` is not base units, when the figure is not plain
 * grouped digits (an exponent, say), or when no reading of it agrees with the
 * value (a figure the server rounded).
 */
export const totalParts = (
  bet: Pick<ShownAmount, "value" | "decimals" | "formatted" | "unit">,
  count: number,
): AmountParts | undefined => {
  if (!/^\d+$/u.test(bet.value) || !Number.isSafeInteger(count) || count < 0) {
    return undefined;
  }
  const { figure, code } = amountParts(bet);
  const units = BigInt(bet.value);
  const format = figureFormats(figure, bet.decimals).find(
    // The figure writes the value whole: the digits it leaves off are zero.
    each =>
      units %
        10n ** BigInt(bet.decimals - Math.min(each.fraction, bet.decimals)) ===
        0n && written(units, bet.decimals, each) === figure,
  );
  return format === undefined
    ? undefined
    : { figure: written(units * BigInt(count), bet.decimals, format), code };
};

/**
 * What `amounts` come to in all (the payouts of one press's rounds, W-104):
 * their `value`s summed as `bigint` base units, written in a reading of one of
 * their figures that writes every one of them back exactly, so nothing is
 * rounded; the code is the first one's. `undefined` for none, when a `value` is
 * not base units, when their units or decimals differ, or when no reading
 * agrees with them all.
 */
export const sumParts = (
  amounts: readonly Pick<
    ShownAmount,
    "value" | "decimals" | "formatted" | "unit"
  >[],
): AmountParts | undefined => {
  const [first] = amounts;
  if (
    first === undefined ||
    amounts.some(
      each =>
        !/^\d+$/u.test(each.value) ||
        each.unit !== first.unit ||
        each.decimals !== first.decimals,
    )
  ) {
    return undefined;
  }
  const read = amounts.map(each => ({
    units: BigInt(each.value),
    figure: amountParts(each).figure,
  }));
  const format = read
    .flatMap(each => figureFormats(each.figure, first.decimals))
    .find(candidate =>
      read.every(
        // The figure writes the value whole: the digits it leaves off are zero.
        each =>
          each.units %
            10n **
              BigInt(
                first.decimals - Math.min(candidate.fraction, first.decimals),
              ) ===
            0n &&
          written(each.units, first.decimals, candidate) === each.figure,
      ),
    );
  return format === undefined
    ? undefined
    : {
        figure: written(
          read.reduce((sum, each) => sum + each.units, 0n),
          first.decimals,
          format,
        ),
        code: amountParts(first).code,
      };
};
