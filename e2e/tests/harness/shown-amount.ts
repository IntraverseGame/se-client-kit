// An amount as the Wrapper shows it (W-34): the figure, then the amount's
// currency code ("1.94 EUR"). The e2e suite cannot import the Wrapper, and this
// is deliberately not a copy of its rule: it knows only the exact served forms
// the suite's engines and vectors write, each tied to its one currency, and
// throws on any other form, so a test never passes on the Wrapper's own reading
// of an amount (a "$1.00" served for EUR fails here instead of agreeing).

/** A currency mark the suite's engines write, and the one code it belongs to. */
const MARKS: Readonly<Record<string, string>> = { "€": "EUR", $: "USD" };

/** "€1.94", "-€1.00", "$25.00": a mark before a point-decimal figure. */
const MARK_FIRST = /^([+-]?)([€$])(\d{1,3}(?:,\d{3})*(?:\.\d+)?)$/u;
/** "1.00 USDT", "1 ETH", "1.1579e59 ETH": a figure, then the code. */
const CODE_LAST = /^(\d+(?:\.\d+)?(?:e\d+)?) ([A-Z]+)$/u;

/** `amount`'s `formatted` and `unit` as the Wrapper shows them. */
export const shownAmount = (amount: unknown): string => {
  const record = (amount ?? {}) as Record<string, unknown>;
  const formatted = String(record["formatted"]);
  const unit = String(record["unit"]);
  const code = (unit.split("-")[0] ?? "").toUpperCase();
  if (!/\d/u.test(formatted)) return formatted;
  const marked = MARK_FIRST.exec(formatted);
  if (marked !== null && MARKS[marked[2] ?? ""] === code) {
    return `${marked[1] ?? ""}${marked[3] ?? ""} ${code}`;
  }
  const coded = CODE_LAST.exec(formatted);
  if (coded !== null && coded[2] === code) return `${coded[1] ?? ""} ${code}`;
  throw new Error(
    `shownAmount: no known served form for ${JSON.stringify({ formatted, unit })}`,
  );
};
