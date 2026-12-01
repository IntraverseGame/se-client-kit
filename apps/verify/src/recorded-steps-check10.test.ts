// V-23, VT-17: check 10 over the five recorded verify bodies `verify/v1/<case>`
// (vendored, test-only), run by the page's own check functions
// (`fixtures/recorded-steps.ts`). They are the first multi-step signed rounds:
// check 10 matches for each with item 8 run, and a tampered copy names the rule
// it breaks. Their verdict is `recorded-steps-payout.test.ts`'s (#290).

import { describe, expect, it } from "vitest";

import {
  appended,
  RECORDED_NAMES as NAMES,
  runRecorded as run,
  signedAction as signed,
} from "./fixtures/recorded-steps.ts";
import { MESSAGES as M } from "./messages.ts";

describe("check 10 over the recorded steps bodies", () => {
  it.each(NAMES)(
    "%s: checks 3, 5, and 7 match, and check 10 matches with item 8 run",
    async name => {
      const { signature, commitments, outcome, check10, item8 } =
        await run(name);
      expect(signature.result.status).toBe("matches");
      expect(commitments.status).toBe("matches");
      expect(outcome.status).toBe("matches");
      expect(check10.comparisons.filter(c => !c.matches)).toEqual([]);
      expect(check10.status).toBe("matches");
      expect(item8?.matches).toBe(true);
      expect(check10.actions?.unchecked).toEqual([M["actions.completeness"]]);
    },
  );

  it("an action after the cash-out is a mismatch of item 8 naming it", async () => {
    const { check10, item8 } = await run(
      "steps-cash-out",
      appended(signed(4, "cash_out", "cash out", [0, 1])),
    );
    expect(check10.status).toBe("mismatch");
    expect(item8?.name).toBe(`${M["actions.item8"]}, action 4`);
    expect(item8?.recomputed).toBe(`${M["actions.afterCashOut"]} (action 3)`);
  });

  it("an action after the losing pick is a mismatch of item 8 naming it", async () => {
    const { check10, item8 } = await run(
      "steps-loss",
      appended(signed(3, "action", "pick row 2 tile 0", [0, 1, 2])),
    );
    expect(check10.status).toBe("mismatch");
    expect(item8?.recomputed).toBe(
      `${M["actions.afterLosingPick"]} (action 2)`,
    );
  });

  it("a cash-out after the full-depth win's last pick is a mismatch of item 8", async () => {
    const { check10, item8 } = await run(
      "steps-full-depth-win",
      appended(signed(4, "cash_out", "cash out", [0, 1, 2])),
    );
    expect(check10.status).toBe("mismatch");
    expect(item8?.recomputed).toBe(`${M["actions.afterLastPick"]} (action 3)`);
  });

  it("a cancel after another action is a mismatch of item 8", async () => {
    const { check10, item8 } = await run(
      "steps-expired",
      appended(signed(2, "cancel", "cancel", [])),
    );
    expect(check10.status).toBe("mismatch");
    expect(item8?.name).toBe(`${M["actions.item8"]}, action 2`);
    expect(item8?.recomputed).toBe(M["actions.cancelAlone"]);
  });

  it("the cancel body's cancel with sequence 2 is item 1's mismatch; item 8 holds for a lone cancel", async () => {
    const { check10, item8 } = await run("steps-cancel", e => ({
      ...e,
      actions: e.actions.map(a => ({ ...a, sequence: 2 })),
    }));
    expect(check10.status).toBe("mismatch");
    expect(check10.comparisons.find(c => !c.matches)?.name).toContain(
      `${M["actions.order"]}, action 1`,
    );
    expect(item8?.matches).toBe(true);
  });

  it("the expired body stops at a surviving pick: no violation", async () => {
    const { evidence, item8 } = await run("steps-expired");
    expect(evidence.closeReason).toBe("expired");
    expect(item8?.matches).toBe(true);
  });
});
