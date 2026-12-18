// An amount as the Wrapper shows it (W-34): the figure of the Snapshot's
// `formatted`, its currency sign or code taken off, then the unit's code up to
// its first "-", in capitals ("1.94 EUR"). The e2e suite cannot import the
// Wrapper, so this is its own reading of the same rule.

/** `amount`'s `formatted` and `unit` as the Wrapper shows them. */
export const shownAmount = (amount: unknown): string => {
  const record = (amount ?? {}) as Record<string, unknown>;
  const formatted = String(record["formatted"]);
  const unit = String(record["unit"]);
  const match = /([+\-−]?)[^\d+\-−]*(\d(?:.*\d)?)/u.exec(formatted);
  if (match === null) return formatted;
  const code = (unit.split("-")[0] ?? "").toUpperCase();
  return `${match[1] ?? ""}${match[2] ?? ""} ${code}`;
};
