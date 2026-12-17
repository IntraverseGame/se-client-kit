// Semantic versions for the SDK version gate (W-110, ADR-026): what a `hello`'s
// `controls.sdk.version` must be, and plain semver precedence, pre-releases
// included and build metadata ignored. Hand-written, with no dependency.

/** A semver version, as semver.org's grammar has it. */
const SEMVER =
  /^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(?:-((?:0|[1-9][0-9]*|[0-9]*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9][0-9]*|[0-9]*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/u;

const NUMERIC = /^[0-9]+$/u;

/** A parsed version: its three numbers and its pre-release identifiers. */
export type Semver = {
  readonly core: readonly [string, string, string];
  readonly pre: readonly string[];
};

/** The version, or `undefined` for text that is not a semver version. */
export const parseSemver = (text: string): Semver | undefined => {
  const match = SEMVER.exec(text);
  if (match === null) return undefined;
  const [, major = "", minor = "", patch = "", pre] = match;
  return {
    core: [major, minor, patch],
    pre: pre === undefined ? [] : pre.split("."),
  };
};

/** Whether `text` is a semver version. */
export const isSemver = (text: string): boolean => SEMVER.test(text);

/** Numbers of any length, without leading zeros: by length, then by text. */
const compareNumbers = (a: string, b: string): number =>
  a.length === b.length ? (a < b ? -1 : a > b ? 1 : 0) : a.length - b.length;

const compareIdentifiers = (a: string, b: string): number => {
  const numericA = NUMERIC.test(a);
  const numericB = NUMERIC.test(b);
  if (numericA && numericB) return compareNumbers(a, b);
  // A numeric identifier is lower than an alphanumeric one.
  if (numericA !== numericB) return numericA ? -1 : 1;
  return a < b ? -1 : a > b ? 1 : 0;
};

/** Semver precedence: negative when `a` is lower, 0 when equal. */
export const compareSemver = (a: Semver, b: Semver): number => {
  for (let index = 0; index < 3; index += 1) {
    const order = compareNumbers(a.core[index] ?? "", b.core[index] ?? "");
    if (order !== 0) return order;
  }
  // A version without a pre-release is higher than one with.
  if (a.pre.length === 0 || b.pre.length === 0) {
    return b.pre.length - a.pre.length;
  }
  const length = Math.min(a.pre.length, b.pre.length);
  for (let index = 0; index < length; index += 1) {
    const order = compareIdentifiers(a.pre[index] ?? "", b.pre[index] ?? "");
    if (order !== 0) return order;
  }
  return a.pre.length - b.pre.length;
};
