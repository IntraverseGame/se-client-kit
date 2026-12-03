// Check 10 over lists signed by an ephemeral `createSigner` key (OQ-SA15: no
// key is written into a file): a long list, a failure beyond the displayed
// rows, and the 1000-action limit (V-23, VT-17).

import { beforeAll, describe, expect, it } from "vitest";

import {
  ephemeralRound,
  type SignedRound,
  withAction,
  withActions,
} from "./fixtures/signed-actions.ts";
import {
  checkSignedActions,
  MAX_DISPLAYED_ACTIONS,
} from "./signed-actions-check.ts";
import { MAX_ACTIONS } from "./signed-path.ts";

/** Each of `count` picks (tiles 0 and 1) survives: its node's loser is tile 2. */
const survivingLosers = (count: number): number[][] =>
  Array.from({ length: count }, () => [2]);

// The 250-action list is signed once and shared read-only, so the two tests
// that read it time only the check. The check itself recovers every signature
// (pure-JS secp256k1, about 0.5 s for 250 alone), and a CI runner with every
// test file in parallel once took the first test over Vitest's 5 s default
// (#343). The lists and assertions are fixed; only the time limit of the tests
// that check the long list is raised.
const LONG_LIST_TIMEOUT_MS = 30_000;

describe("check 10 over an ephemeral key's list", () => {
  let long: SignedRound;
  // Signs the shared 250-action list once.
  beforeAll(() => {
    long = ephemeralRound(250);
  }, LONG_LIST_TIMEOUT_MS);

  it(
    "matches for 250 actions and lists only 100 rows",
    { timeout: LONG_LIST_TIMEOUT_MS },
    () => {
      const result = checkSignedActions(
        long.evidence,
        long.pins,
        long.created,
        true,
        survivingLosers(250),
      );
      expect(result.comparisons.filter(c => !c.matches)).toEqual([]);
      expect(result.status).toBe("matches");
      expect(result.actions?.total).toBe(250);
      expect(result.actions?.rows).toHaveLength(MAX_DISPLAYED_ACTIONS);
    },
  );

  it(
    "a failing item beyond row 100 still names its sequence",
    { timeout: LONG_LIST_TIMEOUT_MS },
    () => {
      const result = checkSignedActions(
        withAction(long, 120, { signature: `0x${"11".repeat(65)}` }),
        long.pins,
        long.created,
        true,
      );
      expect(result.status).toBe("mismatch");
      expect(result.comparisons.find(c => !c.matches)?.name).toContain(
        "action 121",
      );
      expect(result.actions?.rows).toHaveLength(MAX_DISPLAYED_ACTIONS);
    },
  );

  it("more than MAX_ACTIONS actions are not authenticated: not checked, 100 rows, limit named", () => {
    const round = ephemeralRound(1);
    const evidence = withActions(round, actions => {
      const [first] = actions;
      actions.length = 0;
      for (let sequence = 1; sequence <= MAX_ACTIONS + 1; sequence += 1) {
        actions.push({ ...(first as NonNullable<typeof first>), sequence });
      }
    });
    const result = checkSignedActions(
      evidence,
      round.pins,
      round.created,
      true,
    );
    expect(result.status).toBe("not-checked");
    expect(result.note).toContain("1000");
    expect(result.comparisons).toEqual([]);
    expect(result.actions?.total).toBe(MAX_ACTIONS + 1);
    expect(result.actions?.rows).toHaveLength(MAX_DISPLAYED_ACTIONS);
    expect(result.actions?.rows.map(r => r.signedBy)).not.toContain("key");
  });
});
