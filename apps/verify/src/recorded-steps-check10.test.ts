// V-23, VT-17: check 10 over the five recorded verify bodies `verify/v1/<case>`
// (vendored, test-only), run by the page's own check functions
// (`fixtures/recorded-steps.ts`). They are the first multi-step signed rounds:
// check 10 matches for each with item 8 run, and a tampered copy names the rule
// it breaks. Their verdict is `recorded-steps-payout.test.ts`'s (#290).

import { describe, expect, it } from "vitest";

import {
  closeExpiredFlipped,
  closePayoutPlusOne,
  closeSignatureOf,
  failedNames,
  withClose,
} from "./fixtures/recorded-close.ts";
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
    },
  );

  // Item 10: the engine's signed close statement recovers to the pinned
  // signer, names the last action, and agrees on the payout and `expired`.
  it.each(NAMES.filter(name => name !== "steps-cancel"))(
    "%s: the close statement matches and lifts the completeness label",
    async name => {
      const { check10 } = await run(name);
      const close = check10.comparisons.filter(c =>
        c.name.startsWith("close authorization"),
      );
      expect(close.map(c => c.name)).toEqual([
        M["actions.closeSignature"],
        M["actions.closeLast"],
        M["actions.closePayout"],
        M["actions.closeExpired"],
      ]);
      expect(close.every(c => c.matches)).toBe(true);
      expect(check10.actions?.complete).toBe(true);
      expect(check10.actions?.unchecked).toEqual([
        M["actions.closeResultHash"],
      ]);
    },
  );

  it("the canceled body carries no close statement and keeps the label", async () => {
    const { check10, evidence } = await run("steps-cancel");
    expect(evidence.closeAuthorization).toBeUndefined();
    expect(check10.actions?.complete).toBe(false);
    expect(check10.actions?.unchecked).toEqual([M["actions.completeness"]]);
  });

  describe("the recorded close statements, tampered", () => {
    const NAME = {
      signature: M["actions.closeSignature"],
      last: M["actions.closeLast"],
      payout: M["actions.closePayout"],
      expired: M["actions.closeExpired"],
    };

    it("another body's signature is not this round's", async () => {
      expect(
        await failedNames(
          "steps-cash-out",
          withClose({ signature: await closeSignatureOf("steps-loss") }),
        ),
      ).toEqual([NAME.signature]);
    });

    it("a changed lastActionHash fails the signature and the hash", async () => {
      expect(
        await failedNames(
          "steps-cash-out",
          withClose({ lastActionHash: `0x${"00".repeat(32)}` }),
        ),
      ).toEqual([NAME.signature, NAME.last]);
    });

    it("a payout off by one base unit fails the signature and the payout", async () => {
      expect(await failedNames("steps-cash-out", closePayoutPlusOne)).toEqual([
        NAME.signature,
        NAME.payout,
      ]);
    });

    it("a flipped expired flag fails the signature and expired", async () => {
      expect(await failedNames("steps-cash-out", closeExpiredFlipped)).toEqual([
        NAME.signature,
        NAME.expired,
      ]);
    });

    it("the time limit stripped from the body is caught by the signed expired flag", async () => {
      expect(
        await failedNames("steps-expired", e => ({
          ...e,
          closeReason: undefined,
        })),
      ).toEqual([NAME.expired]);
    });

    it("a last action dropped from the list: the statement names one the list lacks", async () => {
      const { check10 } = await run("steps-cash-out", e => ({
        ...e,
        actions: e.actions.slice(0, 2),
      }));
      expect(
        check10.comparisons.filter(c => !c.matches).map(c => c.name),
      ).toContain(NAME.last);
      expect(check10.status).toBe("mismatch");
      expect(check10.actions?.complete).toBe(false);
    });

    it("a body with the statement removed keeps the label and still matches", async () => {
      const { check10 } = await run("steps-cash-out", e => ({
        ...e,
        closeAuthorization: undefined,
      }));
      expect(check10.status).toBe("matches");
      expect(check10.actions?.complete).toBe(false);
      expect(check10.actions?.unchecked).toEqual([M["actions.completeness"]]);
    });
  });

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
