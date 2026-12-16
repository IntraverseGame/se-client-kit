// The rule set of V-37 from the verify data's `startRule` and the player's
// evidence, then the checks of that rule set: the `block` set's are
// `verify-round.ts` (V-12), the `player-seed` set's `player-seed-round.ts`
// (V-38). A disagreement fails the round and an unknown rule set is not
// recomputable; neither falls back to the engine's choice.

import type { EvidenceFragment } from "@intraverse/se-client-signing";

import type { ChainReadDeps } from "./chain-read.ts";
import { compare, settled } from "./check-result.ts";
import { configFor, type VerifyConfig } from "./environment-config.ts";
import { factsOf } from "./player-seed-facts.ts";
import { verifyPlayerSeedRound } from "./player-seed-round.ts";
import type { RoundEvidence } from "./round-evidence.ts";
import {
  failureVerdict,
  type RoundReport,
  type Verdict,
} from "./round-report.ts";
import { chooseRuleSet } from "./rule-sets.ts";
import { verifyRound } from "./verify-round.ts";

const NONE: EvidenceFragment = { kind: "none" };

/**
 * Runs the checks of the round's rule set, asked for as `asked`, with the
 * player's evidence from the link. When `signal` aborts, the run rejects with
 * an `AbortError`: an aborted run has no report.
 */
export const verifyByRuleSet = async (
  deps: ChainReadDeps,
  config: VerifyConfig,
  evidence: RoundEvidence,
  asked: string,
  signal: AbortSignal | undefined,
  link: EvidenceFragment = NONE,
): Promise<RoundReport> => {
  const choice = chooseRuleSet(
    evidence.startRule,
    evidence.playerSeed !== undefined,
    link.kind === "evidence" && link.evidence.commitment !== undefined,
  );
  const first = settled(1, [compare("roundId", asked, evidence.roundId)]);
  const stop = (
    checks: RoundReport["checks"],
    verdict: Verdict,
  ): RoundReport => ({
    roundId: asked,
    evidence,
    checks,
    verdict,
    link: link.kind,
  });
  if (choice.kind === "unknown") {
    return stop([first], {
      kind: "not-recomputable",
      reason: "unknown-rule-set",
    });
  }
  if (choice.kind === "disagree") {
    const checks = [
      first,
      settled(19, [compare("rule set", choice.evidence, choice.engine)], {
        note: "The evidence and the engine's data name different rule sets, so the round fails. This page does not prefer the engine's.",
      }),
    ];
    return stop(checks, failureVerdict(checks) as Verdict);
  }
  const pinned = configFor(config, evidence.demo === true);
  const report =
    choice.ruleSet === "player-seed"
      ? await verifyPlayerSeedRound(
          deps,
          factsOf(
            pinned,
            evidence,
            asked,
            link.kind === "evidence" ? link.evidence : undefined,
          ),
          link.kind,
          signal,
        )
      : await verifyRound(pinned, evidence, asked, signal);
  return { ...report, link: link.kind };
};
