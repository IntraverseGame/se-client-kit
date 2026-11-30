// Check 10 (V-23, VT-17): the vendored signing vectors replay, and every
// failure of an item is a mismatch naming the action. The signatures are the
// vectors' own; lists the vectors do not provide are in
// `signed-actions-limits.test.ts`, signed by an ephemeral key. Items 5 to 7 and
// 9 are in `signed-path.test.ts`.

import { createSigner } from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import type { CheckResult } from "./check-result.ts";
import type { Comparison } from "./fairness-checks.ts";
import { highS } from "./fixtures/rounds.ts";
import {
  ephemeralRound,
  type SignedRound,
  signatureOf,
  swapped,
  vectorRounds,
  withAction,
  withNewRound,
} from "./fixtures/signed-actions.ts";
import { MESSAGES as M } from "./messages.ts";
import type { RoundEvidence } from "./round-evidence.ts";
import { checkSignedActions } from "./signed-actions-check.ts";

const run = (
  round: SignedRound,
  evidence: RoundEvidence = round.evidence,
  ended = true,
): CheckResult =>
  checkSignedActions(evidence, round.pins, round.created, ended);

const failed = (result: CheckResult): readonly Comparison[] =>
  result.comparisons.filter(c => !c.matches);

const [worked, ...closes] = vectorRounds() as [SignedRound, ...SignedRound[]];
const withList = closes.filter(r => r.evidence.actions.length > 0);
/** The worked round's first action's own (canonical) signature. */
const SIGNATURE = signatureOf(worked, 0);
const keyOf = (round: SignedRound): string | undefined =>
  round.evidence.createRoundAuth?.newRound.actionKey.toLowerCase();

describe("check 10 over the vendored vectors", () => {
  it.each(
    [worked, ...withList]
      .filter(r => r.name !== "unchecked-cap")
      .filter(r => r.name !== "player-cancel")
      .map(r => [r.name, r] as const),
  )(
    "%s: items 1 to 7 and 9 match, item 8 is not run (no losers)",
    (_name, round) => {
      const result = run(round);
      expect(failed(result)).toEqual([]);
      // Items 1 to 4, then items 5, 6, 7, and 9.
      expect(result.comparisons).toHaveLength(8);
      expect(result.status).toBe("not-checked");
      expect(result.actions?.unchecked).toContain(
        `${M["actions.item8"]}: ${M["actions.noLosers"]}`,
      );
      expect(result.actions?.rows.map(r => r.signedBy)).not.toContain("other");
      expect(result.actions?.total).toBe(round.evidence.actions.length);
    },
  );

  it("player-cancel: a cancel alone needs no losers, so item 8 runs and the check matches", () => {
    const round = withList.find(r => r.name === "player-cancel") as SignedRound;
    const result = run(round);
    expect(failed(result)).toEqual([]);
    expect(result.comparisons).toHaveLength(9);
    expect(result.status).toBe("matches");
  });

  it("a signed cancel with sequence 2 is item 1's mismatch (item 8 holds for a lone cancel)", () => {
    const round = withList.find(r => r.name === "player-cancel") as SignedRound;
    const result = run(round, withAction(round, 0, { sequence: 2 }));
    expect(result.status).toBe("mismatch");
    expect(failed(result)[0]?.name).toContain("action 1");
    expect(failed(result).map(c => c.name)).not.toContain(M["actions.item8"]);
  });

  it("the unchecked vector's text (spin) is outside the grammar: items 5 to 9 not checked, never a mismatch", () => {
    const outside = withList.find(
      r => r.name === "unchecked-cap",
    ) as SignedRound;
    const result = run(outside);
    expect(failed(result)).toEqual([]);
    // Items 1 to 4 ran and match; items 5 to 9 did not.
    expect(result.comparisons).toHaveLength(4);
    expect(result.status).toBe("not-checked");
    expect(result.actions?.rows.map(r => r.signedBy)).toEqual(["key"]);
  });

  it("recomputes the struct hashes the vectors record", () => {
    const [, chain, , transcript] = run(worked).comparisons;
    // The last link is action 4's previous: action 3's recomputed struct hash.
    expect(chain?.recomputed).toBe(worked.structHashes[2]);
    expect(transcript?.recomputed).toBe(worked.structHashes[3]);
  });

  it("starts the chain at the T_0 the page recomputes, not the body's", () => {
    const other = { ...worked, created: `0x${"11".repeat(32)}` } as SignedRound;
    expect(failed(run(other)).map(c => c.name)).toContain(
      "previous hash, action 1",
    );
  });

  it("an empty list (the expired close with no action) is not checked, never a mismatch", () => {
    const empty = closes.find(
      r => r.name === "expire-no-action",
    ) as SignedRound;
    const result = run(empty);
    expect(result.status).toBe("not-checked");
    expect(result.actions?.rows).toEqual([]);
  });

  it("a round that has not ended waits, whatever its actions hold", () => {
    const result = run(worked, worked.evidence, false);
    expect(result.status).toBe("not-checked");
    expect(result.actions).toBeUndefined();
  });
});

describe("check 10, the failures of each item (mismatch, naming the sequence)", () => {
  it("a swapped order: item 1 and the chain name the sequence", () => {
    const result = run(worked, swapped(worked, 1, 2));
    const [order, chain] = failed(result);
    expect(result.status).toBe("mismatch");
    expect(order?.name).toContain("action 2");
    expect(order?.recomputed).toBe("2");
    expect(order?.evidence).toBe("3");
    expect(chain?.name).toContain("action 3");
  });

  it("a changed previous breaks the chain, and the signature over it, at that action", () => {
    const result = run(
      worked,
      withAction(worked, 1, { previous: `0x${"00".repeat(32)}` }),
    );
    expect(result.status).toBe("mismatch");
    expect(failed(result).map(c => c.name)).toEqual([
      "previous hash, action 2",
      "signature recovers to the round's key, action 2",
    ]);
  });

  it("a signature of another key recovers to another address", () => {
    const round = ephemeralRound(3);
    const other = ephemeralRound(3);
    const result = run(
      round,
      withAction(round, 1, { signature: signatureOf(other, 1) }),
    );
    const [c, ...rest] = failed(result);
    expect(rest).toEqual([]);
    expect(c?.name).toContain("action 2");
    expect(c?.recomputed).toBe(keyOf(round));
    expect(c?.evidence).not.toBe(c?.recomputed);
    expect(result.actions?.rows[1]?.signedBy).toBe("other");
  });

  it.each([
    ["a high s (malleated)", highS(SIGNATURE)],
    ["a v of 0", `${SIGNATURE.slice(0, 130)}00`],
    ["a v of 1", `${SIGNATURE.slice(0, 130)}01`],
  ])("%s is refused, never normalized", (_name, signature) => {
    const result = run(worked, withAction(worked, 0, { signature }));
    const [c] = failed(result);
    expect(result.status).toBe("mismatch");
    expect(c?.name).toContain("action 1");
    expect(c?.evidence).toBeUndefined();
    expect(result.note).toContain("action 1");
    expect(result.note).toContain("signature");
  });

  it("another kind's type recovers to another address", () => {
    const result = run(worked, withAction(worked, 0, { kind: "cash_out" }));
    expect(failed(result).map(c => c.name)).toContain(
      "signature recovers to the round's key, action 1",
    );
  });

  it("another round id fails item 3", () => {
    const result = run(
      worked,
      withNewRound(worked, { roundId: `0x${"22".repeat(32)}` }),
    );
    expect(failed(result).map(c => c.name)).toContain(
      "signature recovers to the round's key, action 1",
    );
  });

  it("another domain pair fails item 3", () => {
    const pins = {
      ...worked.pins,
      registryDomain: {
        ...worked.pins.registryDomain,
        verifyingContract: `0x${"33".repeat(20)}` as const,
      },
    };
    const result = checkSignedActions(
      worked.evidence,
      pins,
      worked.created,
      true,
    );
    expect(failed(result).map(c => c.name)).toContain(
      "signature recovers to the round's key, action 1",
    );
  });

  it("another action key fails item 3", () => {
    const result = run(
      worked,
      withNewRound(worked, { actionKey: createSigner().address }),
    );
    expect(result.status).toBe("mismatch");
    expect(failed(result).map(c => c.name)).toContain(
      "signature recovers to the round's key, action 1",
    );
  });

  it.each([
    ["off by one digit", `${worked.evidence.transcriptHash?.slice(0, -1)}0`],
    ["absent", undefined],
  ])(
    "a transcriptHash that is %s is item 4's mismatch",
    (_name, transcriptHash) => {
      // The worked round's last hash does not end in 0, so the first differs.
      const result = run(worked, { ...worked.evidence, transcriptHash });
      const [c, ...rest] = failed(result);
      expect(result.status).toBe("mismatch");
      expect(rest).toEqual([]);
      expect(c?.name).toBe("transcriptHash");
      expect(c?.recomputed).toBe(worked.structHashes[3]);
    },
  );

  it("a sequence outside uint32 is refused, naming the field", () => {
    const result = run(worked, withAction(worked, 0, { sequence: 2 ** 32 }));
    expect(result.status).toBe("mismatch");
    expect(result.note).toContain("action 4294967296, sequence");
  });

  it("a text with a lone surrogate is refused, naming the field", () => {
    const result = run(
      worked,
      withAction(worked, 0, { action: "pick row 0 tile \uD800" }),
    );
    expect(result.status).toBe("mismatch");
    expect(result.note).toContain("action 1, action)");
  });
});

describe("check 10 needs its inputs on an ended round", () => {
  it("names a missing newRound, seedHash, and created", () => {
    const noAuth = run(worked, {
      ...worked.evidence,
      createRoundAuth: undefined,
    });
    expect(noAuth.status).toBe("mismatch");
    expect(failed(noAuth).map(c => c.name)).toContain("newRound");
    const noSeed = run(worked, {
      ...worked.evidence,
      fairnessProof: undefined,
    });
    expect(failed(noSeed).map(c => c.name)).toEqual(["seedHash"]);
    const noCreated = checkSignedActions(
      worked.evidence,
      worked.pins,
      undefined,
      true,
    );
    expect(failed(noCreated).map(c => c.name)).toEqual(["created (check 3)"]);
  });
});
