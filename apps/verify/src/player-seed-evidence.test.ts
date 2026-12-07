// VT-23: a `player-seed` round's check 19, the rule set (V-37), and the verdict (V-38).

import type { Evidence, EvidenceFragment } from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import type { CheckId, CheckResult } from "./check-result.ts";
import {
  HASH,
  linkedEvidence,
  SEED_ROUND_ID,
} from "./fixtures/player-seed-case.ts";
import {
  seededBookBody,
  seededConfigBody,
} from "./fixtures/player-seed-round.ts";
import {
  type Json,
  rec,
  seeded,
  startsOf,
  read,
  run,
  check,
  failing,
  statuses,
  bookLink,
} from "./fixtures/player-seed-run.ts";
import { playerSeedVerdictOf } from "./player-seed-verdict.ts";
import { chooseRuleSet } from "./rule-sets.ts";

describe("a drawn round that holds (V-38)", () => {
  it("runs checks 1 and 12 to 20 in order, and matches, naming what was not run", async () => {
    const report = await run(await seededBookBody());
    expect(statuses(report)).toEqual([
      "1:matches",
      "12:matches",
      "13:matches",
      "14:matches",
      "15:matches",
      "16:matches",
      "17:matches",
      "18:not-applicable",
      "19:not-checked",
      "20:not-checked",
    ]);
    // Without evidence, check 14 ran on the engine's copy only (V-38).
    expect(report.verdict).toEqual({ kind: "matches", unrun: [14, 19, 20] });
    expect(check(report, 19).note).toMatch(/check 14.*this check/u);
  });

  it("matches with every check run when the link carries the player's evidence", async () => {
    const report = await run(await seededBookBody(), { link: bookLink() });
    expect(statuses(report).slice(-3)).toEqual([
      "18:not-applicable",
      "19:matches",
      "20:not-checked",
    ]);
    expect(failing(report, 14)).toEqual([]);
    expect(check(report, 14).comparisons.map(c => c.name)).toEqual([
      "playerSeedHash (the engine's accepted start)",
      "playerSeedHash (your own seed parts)",
    ]);
    expect(report.verdict).toEqual({ kind: "matches", unrun: [20] });
  });

  it("recomputes the round seed and the row from s and the player's seed, never from the engine's", async () => {
    // The engine's `reveal.seed` and `book.drawn` are compared, not trusted.
    const report = await run(
      await seededBookBody(body => {
        rec(body["reveal"])["seed"] = HASH("ab");
      }),
    );
    expect(failing(report, 17)).toEqual(["seed (reveal.seed)"]);
    expect(report.verdict).toEqual({ kind: "mismatch", failed: [17] });
  });
});

const failed19 = async (
  overrides: Partial<Evidence>,
  mutate?: (b: Json) => void,
) =>
  failing(
    await run(await seededBookBody(mutate), { link: bookLink(overrides) }),
    19,
  );

describe("check 19, the player's evidence against the engine's data", () => {
  it("fails every difference between the evidence and the engine's data", async () => {
    const other = linkedEvidence();
    expect(await failed19({ secret: HASH("12") as `0x${string}` })).toEqual([
      "secret",
    ]);
    expect(await failed19({ fresh: HASH("12") as `0x${string}` })).toEqual([
      "fresh (the accepted start's)",
    ]);
    expect(
      await failed19({}, b => {
        rec(startsOf(b)[0]?.["receipt"])["result"] = 2;
      }),
    ).toContain("receipt result");
    // A commitment the player holds that is not the engine's.
    expect(other.commitment?.signature).toBeDefined();
  });

  it("fails a start the player signed that the engine does not carry", async () => {
    const names = await failed19({}, b => {
      seeded(b)["starts"] = [];
    });
    expect(names).toEqual([
      "start digest",
      "start signature",
      "receipt start",
      "receipt signature",
      "receipt result",
      "receipt receivedAt",
    ]);
  });

  it("fails a commitment in the link that the engine did not sign", async () => {
    const link = linkedEvidence({}, SEED_ROUND_ID, "book");
    const tampered: EvidenceFragment = {
      kind: "evidence",
      evidence: {
        ...link,
        commitment: {
          ...(link.commitment as NonNullable<Evidence["commitment"]>),
          signature: link.start?.signature as `0x${string}`,
        },
      },
    };
    const report = await run(await seededBookBody(), { link: tampered });
    expect(failing(report, 19)).toEqual(["commitment signature"]);
    expect(report.verdict).toEqual({ kind: "mismatch", failed: [19] });
  });

  it("says the evidence was unreadable, and runs on the engine's data alone", async () => {
    const report = await run(await seededBookBody(), {
      link: { kind: "unreadable" },
    });
    expect(report.link).toBe("unreadable");
    expect(check(report, 19).note).toMatch(/could not be read/u);
    expect(report.verdict).toEqual({ kind: "matches", unrun: [14, 19, 20] });
  });
});

describe("the rule set (V-37)", () => {
  it("chooses from the engine's startRule and the evidence's commitment", () => {
    expect(chooseRuleSet(undefined, false, false)).toEqual({
      kind: "chosen",
      ruleSet: "block",
    });
    expect(chooseRuleSet("block", false, false)).toEqual({
      kind: "chosen",
      ruleSet: "block",
    });
    expect(chooseRuleSet("player-seed", true, true)).toEqual({
      kind: "chosen",
      ruleSet: "player-seed",
    });
    expect(chooseRuleSet(undefined, true, false)).toEqual({
      kind: "chosen",
      ruleSet: "player-seed",
    });
    expect(chooseRuleSet("player-seed", false, false)).toEqual({
      kind: "chosen",
      ruleSet: "player-seed",
    });
    expect(chooseRuleSet("block", false, true)).toEqual({
      kind: "disagree",
      evidence: "player-seed",
      engine: "block",
    });
    expect(chooseRuleSet("block", true, false)).toEqual({
      kind: "disagree",
      evidence: "player-seed",
      engine: "block",
    });
    expect(chooseRuleSet("later", false, false)).toEqual({
      kind: "unknown",
      startRule: "later",
    });
  });

  it("fails a round whose evidence and engine name different rule sets, and says so", async () => {
    const body = await seededBookBody(b => {
      b["startRule"] = "block";
      delete b["playerSeed"];
    });
    const report = await run(body, { link: bookLink() });
    expect(report.verdict).toEqual({ kind: "mismatch", failed: [19] });
    expect(check(report, 19).comparisons).toEqual([
      expect.objectContaining({
        name: "rule set",
        recomputed: "player-seed",
        evidence: "block",
        matches: false,
      }),
    ]);
  });

  it("never falls back to the engine's choice for a rule set it does not know", async () => {
    const report = await run(
      await seededBookBody(b => {
        b["startRule"] = "later";
      }),
      { link: bookLink() },
    );
    expect(report.verdict).toEqual({
      kind: "not-recomputable",
      reason: "unknown-rule-set",
    });
    expect(report.checks.map(c => c.id)).toEqual([1]);
  });
});

const statusRow = (
  id: CheckId,
  status: CheckResult["status"],
): CheckResult => ({
  id,
  title: "x",
  status,
  comparisons: [],
});

const all = (
  over: Partial<Record<CheckId, CheckResult["status"]>> = {},
): CheckResult[] =>
  ([1, 10, 12, 13, 14, 15, 16, 17, 19, 20] as const).map(id =>
    statusRow(id, over[id] ?? "matches"),
  );

describe("the verdict of a player-seed round", () => {
  const evidence = read(seededConfigBody());

  it("matches a config round whose actions and result were all checked", () => {
    expect(playerSeedVerdictOf(evidence, all())).toEqual({ kind: "matches" });
  });

  it("fails on a failed check first, naming it", () => {
    expect(playerSeedVerdictOf(evidence, all({ 15: "mismatch" }))).toEqual({
      kind: "mismatch",
      failed: [15],
    });
  });

  it("is not recomputable when the commitment, the secret, or the result was not run", () => {
    for (const id of [12, 16, 17] as const) {
      expect(
        playerSeedVerdictOf(evidence, all({ [id]: "not-checked" })),
      ).toEqual({ kind: "not-recomputable", reason: "player-seed-result" });
    }
  });

  it("qualifies a match by the checks that could not be run", () => {
    expect(playerSeedVerdictOf(evidence, all({ 20: "not-checked" }))).toEqual({
      kind: "matches",
      unrun: [20],
    });
    expect(playerSeedVerdictOf(evidence, all({ 19: "not-checked" }))).toEqual({
      kind: "matches",
      unrun: [14, 19],
    });
  });

  it("is not recomputable without its signed actions, or for a round that is not over", () => {
    expect(playerSeedVerdictOf(evidence, all({ 10: "not-checked" }))).toEqual({
      kind: "not-recomputable",
      reason: "actions-not-checked",
    });
    expect(
      playerSeedVerdictOf({ ...evidence, status: "active" }, all()),
    ).toEqual({ kind: "not-recomputable", reason: "not-ended" });
    expect(
      playerSeedVerdictOf({ ...evidence, closure: "voided" }, all()),
    ).toEqual({ kind: "not-recomputable", reason: "voided" });
    expect(
      playerSeedVerdictOf({ ...evidence, kernelVersion: 99 }, all()),
    ).toEqual({ kind: "not-recomputable", reason: "unknown-kernel" });
  });
});
