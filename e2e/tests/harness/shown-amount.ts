// An amount as the Wrapper shows it (W-34): the figure of the Snapshot's
// `formatted`, its currency sign or code taken off, then the unit's code up to
// its first "-", in capitals ("1.94 EUR"); a `formatted` with anything else
// beside its figure shows whole. The e2e suite cannot import the Wrapper, so
// this is its own reading of the same rule.

const FIGURE = /^(\D*)(\d(?:[\d.,'’\s]*\d)?(?:e[+-]?\d+)?)(.*)$/isu;
const SIGNED = /^([+\-−]?)\s*(.*?)\s*([+\-−]?)$/su;

/** `amount`'s `formatted` and `unit` as the Wrapper shows them. */
export const shownAmount = (amount: unknown): string => {
  const record = (amount ?? {}) as Record<string, unknown>;
  const formatted = String(record["formatted"]);
  const unit = String(record["unit"]);
  const match = FIGURE.exec(formatted);
  if (match === null) return formatted;
  const [, before = "", digits = "", after = ""] = match;
  const [, lead = "", mark = "", trail = ""] = SIGNED.exec(before.trim()) ?? [];
  const code = (unit.split("-")[0] ?? "").toUpperCase();
  const plain = [mark, after].every(text => {
    const beside = text.trim().toUpperCase();
    return (
      /^\p{Sc}*$/u.test(beside) ||
      beside === code ||
      beside === unit.toUpperCase()
    );
  });
  if (!plain || (lead !== "" && trail !== "")) return formatted;
  const figure = `${lead}${trail}${digits}`;
  return code === "" ? figure : `${figure} ${code}`;
};
