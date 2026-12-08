// Test-only. The runner of the `player-seed` round tests (VT-23): a body run
// through the rule-set entry with a pinned configuration and no network, and
// the helpers that read a check's failing comparisons.

import type { Evidence, EvidenceFragment } from "@intraverse/se-client-signing";

import type { CheckId, CheckResult } from "../check-result.ts";
import type { RoundReport } from "../round-report.ts";
import { parseEvidence } from "../verify-body.ts";
import { verifyByRuleSet } from "../verify-rule-set.ts";
import { linkedEvidence, seedCase, SEED_ROUND_ID } from "./player-seed-case.ts";
import { seedConfig } from "./player-seed-config.ts";

export type Json = Record<string, unknown>;
export const rec = (v: unknown): Json => v as Json;

export const deps = {
  fetch: (() =>
    Promise.reject(new Error("no network"))) as unknown as typeof fetch,
  clock: { setTimeout: () => 0, clearTimeout: () => 0 },
  now: () => (1_795_773_610 + 3600) * 1000,
};

export const seeded = (body: Json): Json => rec(body["playerSeed"]);
export const startsOf = (body: Json): Json[] =>
  seeded(body)["starts"] as Json[];
export const commitmentOf = (body: Json): Json =>
  rec(seeded(body)["commitment"]);

export const read = (body: Json) => {
  const evidence = parseEvidence(body);
  if (evidence === undefined) throw new TypeError("the body does not validate");
  return evidence;
};

export const run = (
  body: Json,
  options: {
    link?: EvidenceFragment;
    config?: ReturnType<typeof seedConfig>;
  } = {},
): Promise<RoundReport> =>
  verifyByRuleSet(
    deps,
    options.config ?? seedConfig({ recordEndpoint: undefined }),
    read(body),
    SEED_ROUND_ID,
    undefined,
    options.link,
  );

export const check = (report: RoundReport, id: CheckId): CheckResult => {
  const found = report.checks.find(c => c.id === id);
  if (found === undefined) throw new TypeError(`no check ${String(id)}`);
  return found;
};
export const failing = (report: RoundReport, id: CheckId): string[] =>
  check(report, id)
    .comparisons.filter(c => !c.matches)
    .map(c => c.name);
export const statuses = (report: RoundReport): string[] =>
  report.checks.map(c => `${String(c.id)}:${c.status}`);

export const book = () => seedCase("book");

/** The player's own evidence of the drawn round. */
export const bookLink = (
  overrides: Partial<Evidence> = {},
): EvidenceFragment => ({
  kind: "evidence",
  evidence: linkedEvidence(overrides, SEED_ROUND_ID, "book"),
});
