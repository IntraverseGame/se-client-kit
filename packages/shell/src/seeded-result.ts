// A book round's result from the start's answer (W-86, W-87): read through the
// `snapshot` package's `validateStartResult`, and checked against the first
// Snapshot of the round whose status is `won` or `lost`. The answer has no
// `status`: the result is `won` when its payout is above 0 (as a `bigint`) and
// `lost` at 0. Its `draw` and `payout` are not signed (only the receipt is);
// the agreement check is what flags a contradiction. No amount is added or
// derived: the payout is shown as the answer's `formatted` (W-34).

import {
  parseBaseUnits,
  type ValidSnapshotV2,
  type ValidStartResult,
  validateStartResult,
} from "@intraverse/se-client-snapshot";

/** A book round's result, as the start's answer gave it (W-86). */
export type AnswerResult = {
  /** `won` when the payout is above 0, `lost` at 0. */
  readonly status: "won" | "lost";
  /** The answer's payout: base units as a decimal string, never a number. */
  readonly payout: {
    readonly value: string;
    readonly decimals: number;
    readonly unit: string;
    readonly formatted: string;
  };
  /** The draw's `index` in the book, which the Snapshot must repeat (W-87). */
  readonly drawIndex: number;
  /**
   * The answer's validated `draw`: what an overlapped round is played back from
   * (RFC-011 section G). Not signed, as the payout.
   */
  readonly draw: ValidStartResult["draw"];
};

/** What differed between the start's answer and the round's Snapshot (W-87). */
export type AgreementFailure =
  | "payout-value"
  | "payout-currency"
  | "draw-index";

/**
 * The result in a start's answer, or `undefined` when the answer does not carry
 * a valid `draw` and `payout` (the round then waits for the read).
 */
export const answerResultOf = (body: unknown): AnswerResult | undefined => {
  const checked = validateStartResult(body);
  if (!checked.ok) return undefined;
  const { draw, payout } = checked.value;
  const units = parseBaseUnits(payout.value);
  if (units === undefined) return undefined;
  return Object.freeze({
    status: units > 0n ? "won" : "lost",
    payout: Object.freeze({
      value: payout.value,
      decimals: payout.decimals,
      unit: payout.unit,
      formatted: payout.formatted,
    }),
    drawIndex: draw.index,
    draw,
  });
};

/**
 * Whether a Snapshot of the round agrees with the start's answer (W-87): its
 * payout's value (with its decimals) and currency, and its draw's `index`. The
 * status is not compared: the answer has none. A field the Snapshot does not
 * carry is not compared (W-29: nothing is inferred from an absent field).
 * `undefined` when they agree.
 */
export const disagreementOf = (
  result: AnswerResult,
  snapshot: ValidSnapshotV2,
): AgreementFailure | undefined => {
  const { payout } = snapshot;
  if (payout !== undefined) {
    if (payout.unit !== result.payout.unit) return "payout-currency";
    if (
      payout.decimals !== result.payout.decimals ||
      parseBaseUnits(payout.value) !== parseBaseUnits(result.payout.value)
    ) {
      return "payout-value";
    }
  }
  const index =
    snapshot.config.kind === "book" ? snapshot.config.draw?.index : undefined;
  if (index !== undefined && index !== result.drawIndex) return "draw-index";
  return undefined;
};
