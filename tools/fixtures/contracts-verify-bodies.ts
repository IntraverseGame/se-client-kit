export const VERIFY_BODY_CASES = [
  "batched-book",
  "batched-config",
  "steps-cancel",
  "steps-cash-out",
  "steps-expired",
  "steps-full-depth-win",
  "steps-loss",
] as const;

export const verifyBodyPath = (name: string): string =>
  `src/vectors/verify/v1/${name}.json`;

export const VERIFY_BODY_PATHS: readonly string[] = VERIFY_BODY_CASES.map(
  name => verifyBodyPath(name),
);
