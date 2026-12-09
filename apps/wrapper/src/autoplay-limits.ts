// The player's run limits of autoplay (W-61): "Stop if down by" and "Stop if
// up by", typed in display units of the bet's currency and turned into base
// units with the Snapshot `Amount`'s own `decimals`, as text: never a JS number
// (W-34). The shell keeps the run's net and stops on them
// (packages/shell/src/autoplay-run.ts); here they are only read.

/** What a limit field holds. */
export type LimitInput =
  /** Empty: no limit. */
  | { readonly ok: true; readonly units?: string }
  | {
      readonly ok: false;
      /**
       * `invalid`: not a decimal number above 0 (zero, a sign, an exponent, a
       * separator, a letter); `precision`: more fractional digits than the
       * currency has (refused, never rounded).
       */
      readonly reason: "invalid" | "precision";
    };

/** Digits, then an optional point and digits: a plain decimal, no sign. */
const DECIMAL = /^(?<whole>[0-9]*)(?:\.(?<fraction>[0-9]+))?$/u;
/** The longest base-unit value the shell reads (its base-units bound). */
const MAX_DIGITS = 78;

/**
 * Reads `text` (spaces around it ignored) as an amount of a currency with
 * `decimals` fractional digits: its base units as a decimal string with no
 * leading zero, or why it is refused. An empty field is no limit.
 */
export const parseLimit = (text: string, decimals: number): LimitInput => {
  const typed = text.trim();
  if (typed === "") return { ok: true };
  const match = DECIMAL.exec(typed);
  const whole = match?.groups?.["whole"] ?? "";
  const fraction = match?.groups?.["fraction"] ?? "";
  if (match === null || (whole === "" && fraction === "")) {
    return { ok: false, reason: "invalid" };
  }
  if (fraction.length > decimals) return { ok: false, reason: "precision" };
  const units = `${whole}${fraction.padEnd(decimals, "0")}`.replace(/^0+/u, "");
  if (units === "" || units.length > MAX_DIGITS) {
    return { ok: false, reason: "invalid" };
  }
  return { ok: true, units };
};
