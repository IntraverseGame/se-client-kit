// The environment configuration's optional `autoplay` field (RFC-005 section 6,
// specs/wrapper.md, Configuration): it turns autoplay of book rounds on for the
// deployment, with a rule of its own for an operator it lists. Without it there
// is no autoplay (fail closed); a malformed one refuses the whole document
// (`invalid-autoplay`). The verify page applies the same rule to the same
// document (apps/verify/src/autoplay-config.ts, V-3).

/** One autoplay rule: the counts, the interval, and the loss-limit gate. */
export type AutoplayRule = {
  /** The counts the player may choose, ascending. */
  readonly counts: readonly number[];
  /** The least time a round's result shows before the next start. */
  readonly minIntervalMs: number;
  /** A run cannot begin without the player's loss limit. */
  readonly requireLossLimit: boolean;
};

/**
 * The validated `autoplay` field: the top-level rule, and the rules of the
 * operators it lists (`false`: no autoplay for that operator).
 */
export type AutoplayConfig = AutoplayRule & {
  /** Keyed by operator origin, each an exact entry of `operatorOrigins`. */
  readonly operators: Readonly<Record<string, AutoplayRule | false>>;
};

/** The most counts the field may list. */
export const MAX_AUTOPLAY_COUNTS = 8;
/** The largest count, and the longest interval (the shell's bounds). */
export const MAX_AUTOPLAY_COUNT = 1000;
export const MAX_AUTOPLAY_INTERVAL_MS = 600_000;

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isWhole = (value: unknown, low: number, high: number): value is number =>
  typeof value === "number" &&
  Number.isSafeInteger(value) &&
  value >= low &&
  value <= high;

const RULE_KEYS: ReadonlySet<string> = new Set([
  "counts",
  "minIntervalMs",
  "requireLossLimit",
]);
const TOP_KEYS: ReadonlySet<string> = new Set([...RULE_KEYS, "operators"]);

/** The counts: 1 to 8 whole numbers from 1 to 1000, strictly ascending. */
const readCounts = (counts: unknown): readonly number[] | undefined => {
  if (
    !Array.isArray(counts) ||
    counts.length === 0 ||
    counts.length > MAX_AUTOPLAY_COUNTS
  ) {
    return undefined;
  }
  const list = counts as readonly unknown[];
  const ascending = list.every(
    (count, index) =>
      isWhole(count, 1, MAX_AUTOPLAY_COUNT) &&
      (index === 0 || (list[index - 1] as number) < count),
  );
  return ascending
    ? Object.freeze([...(list as readonly number[])])
    : undefined;
};

/** A rule's fields, with no key but `allowed`. */
const readRule = (
  value: Readonly<Record<string, unknown>>,
  allowed: ReadonlySet<string>,
): AutoplayRule | undefined => {
  if (
    !Object.keys(value).every(key => allowed.has(key)) ||
    !Object.hasOwn(value, "counts") ||
    !Object.hasOwn(value, "minIntervalMs")
  ) {
    return undefined;
  }
  const counts = readCounts(value["counts"]);
  const minIntervalMs = value["minIntervalMs"];
  const requireLossLimit = Object.hasOwn(value, "requireLossLimit")
    ? value["requireLossLimit"]
    : false;
  if (
    counts === undefined ||
    !isWhole(minIntervalMs, 0, MAX_AUTOPLAY_INTERVAL_MS) ||
    typeof requireLossLimit !== "boolean"
  ) {
    return undefined;
  }
  return Object.freeze({ counts, minIntervalMs, requireLossLimit });
};

/**
 * The operators' rules: each key an exact entry of `operatorOrigins` (the same
 * serialized origin, compared as is), each value `false` or a rule. Where
 * `operatorOrigins` is unreadable no key can be checked, and the document is
 * refused for that field already.
 */
const readOperators = (
  value: unknown,
  operatorOrigins: readonly string[] | undefined,
): AutoplayConfig["operators"] | undefined => {
  if (!isRecord(value)) return undefined;
  const entries: [string, AutoplayRule | false][] = [];
  for (const [origin, entry] of Object.entries(value)) {
    if (operatorOrigins !== undefined && !operatorOrigins.includes(origin)) {
      return undefined;
    }
    let rule: AutoplayRule | false | undefined;
    if (entry === false) rule = false;
    else if (isRecord(entry)) rule = readRule(entry, RULE_KEYS);
    if (rule === undefined) return undefined;
    entries.push([origin, rule]);
  }
  return Object.freeze(Object.fromEntries(entries));
};

/**
 * The field, typed and frozen, or `undefined` when it is malformed: `counts` (1
 * to 8 whole numbers from 1 to 1000, strictly ascending, so distinct),
 * `minIntervalMs` (a whole number from 0 to 600 000), the optional
 * `requireLossLimit` (a boolean, `false` when absent), and the optional
 * `operators` (keyed by entries of `operatorOrigins`, each value `false` or a
 * rule of the same three fields), and nothing else.
 */
export const readAutoplayConfig = (
  value: unknown,
  operatorOrigins: readonly string[] | undefined,
): AutoplayConfig | undefined => {
  if (!isRecord(value)) return undefined;
  const rule = readRule(value, TOP_KEYS);
  const operators = Object.hasOwn(value, "operators")
    ? readOperators(value["operators"], operatorOrigins)
    : Object.freeze({});
  return rule === undefined || operators === undefined
    ? undefined
    : Object.freeze({ ...rule, operators });
};

/**
 * The rule for the session's operator (W-61): the operator origin the gate
 * established (ADR-011's proven parent, or the accepted `hello`'s origin),
 * matched exactly against the `operators` keys. A listed operator's entry
 * replaces the top-level rule wholesale (`false`: no autoplay); an unlisted
 * operator, or none (a standalone page), gets the top-level rule.
 */
export const effectiveAutoplay = (
  config: AutoplayConfig | undefined,
  operator?: string,
): AutoplayRule | undefined => {
  if (config === undefined) return undefined;
  if (operator !== undefined && Object.hasOwn(config.operators, operator)) {
    const entry = config.operators[operator];
    return entry === false ? undefined : entry;
  }
  return Object.freeze({
    counts: config.counts,
    minIntervalMs: config.minIntervalMs,
    requireLossLimit: config.requireLossLimit,
  });
};
