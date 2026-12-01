// Check 10, item 10 (V-23, VT-17): the six `closeRound` rounds of the vendored
// `signing.json`, each with the engine's signed close statement of the vector
// and its signer as the pinned one.

import { describe, expect, it } from "vitest";

import type { SignedRound } from "./fixtures/signed-actions.ts";
import {
  closeAuthorizationOf,
  vectorCloses,
  withCloseAuthorization,
} from "./fixtures/signed-close.ts";
import type { RoundEvidence } from "./round-evidence.ts";
import { checkSignedActions } from "./signed-actions-check.ts";

// No losers: the `closes` rounds are signing vectors and not engine sequences,
// so item 8 does not run over them (the spec's test plan).
const run = (round: SignedRound, evidence: RoundEvidence = round.evidence) =>
  checkSignedActions(evidence, round.pins, round.created, true);

const failed = (result: ReturnType<typeof run>): readonly string[] =>
  result.comparisons
    .filter(c => c.name.startsWith("close authorization") && !c.matches)
    .map(c => c.name);

describe("the vendored closeRound vectors", () => {
  it("holds the six rounds a signed close statement is vendored for", () => {
    expect(vectorCloses().map(r => r.name)).toEqual([
      "cashout-half",
      "cashout-cap",
      "cashout-max-depth",
      "loss",
      "expired-with-actions",
      "unchecked-cap",
    ]);
  });

  it.each(vectorCloses().map(r => [r.name, r] as const))(
    "%s: the statement recovers to the vector's signer and names the list's last action",
    (_name, round) => {
      const result = run(round);
      expect(failed(result)).toEqual([]);
      expect(result.actions?.complete).toBe(true);
    },
  );

  it("a statement over another list's last action is a mismatch", () => {
    const [first, second] = vectorCloses() as [SignedRound, SignedRound];
    const result = run(
      first,
      withCloseAuthorization(first.evidence, closeAuthorizationOf(second)),
    );
    expect(failed(result)).toContain("close authorization lastActionHash");
  });
});
