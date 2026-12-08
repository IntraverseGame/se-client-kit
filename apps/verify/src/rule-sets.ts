// The rule sets this page implements (V-37), beside `kernels.ts`: `block`, the
// rules of old rounds (checks 1 to 11, unchanged), and `player-seed`, the rules
// of every round the engine starts under the player's seed (checks 12 to 20,
// V-38). A round never changes its rule set. The rule set comes from two
// sources, the verify data's `startRule` and the player's evidence (a
// commitment in the link means `player-seed`); if they differ the round fails,
// and the engine's is never preferred.

export type RuleSetId = "block" | "player-seed";

/** The rule sets this page knows; which checks each runs is the verdict code's. */
const RULE_SETS: ReadonlySet<string> = new Set<RuleSetId>([
  "block",
  "player-seed",
]);

const isRuleSet = (value: string): value is RuleSetId => RULE_SETS.has(value);

/** What the two sources say, before any check runs. */
export type RuleSetChoice =
  /** One rule set, with the sources agreeing (or only one speaking). */
  | { readonly kind: "chosen"; readonly ruleSet: RuleSetId }
  /** The evidence and the engine's `startRule` name different rule sets. */
  | {
      readonly kind: "disagree";
      readonly evidence: RuleSetId;
      readonly engine: RuleSetId;
    }
  /** A `startRule` this page does not know (V-8). */
  | { readonly kind: "unknown"; readonly startRule: string };

/**
 * `startRule` is the verify data's. A commitment, in the link (`linked`) or in
 * the body (`hasPlayerSeed`), means `player-seed`; a body without `startRule`
 * is `player-seed` only for that reason.
 */
export const chooseRuleSet = (
  startRule: string | undefined,
  hasPlayerSeed: boolean,
  linked: boolean,
): RuleSetChoice => {
  const implied: RuleSetId | undefined =
    linked || hasPlayerSeed ? "player-seed" : undefined;
  const engine = startRule ?? implied ?? "block";
  if (!isRuleSet(engine)) return { kind: "unknown", startRule: engine };
  return implied !== undefined && implied !== engine
    ? { kind: "disagree", evidence: implied, engine }
    : { kind: "chosen", ruleSet: engine };
};
