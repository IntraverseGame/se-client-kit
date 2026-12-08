import type { RoundCheck } from "./round-input.ts";

/** What a round keeps of the shell's checks once it ends (W-59). */
export type RoundVerdict = Pick<
  RoundCheck,
  | "verdict"
  | "failure"
  | "tipFailure"
  | "startFailure"
  | "signedStart"
  | "seeded"
  | "seededFailure"
>;
