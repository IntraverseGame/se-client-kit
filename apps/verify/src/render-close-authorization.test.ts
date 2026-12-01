// @vitest-environment jsdom
// VT-17's display of the close authorization (V-23, V-14): item 10's comparisons
// under check 10's heading, the statement that no later action was dropped only
// when it matched, and the completeness label lifted only then.

import { describe, expect, it } from "vitest";

import { shown, surviving } from "./fixtures/check10-view.ts";
import { ephemeralRound } from "./fixtures/signed-actions.ts";
import { CLOSED_PAYOUT, closedRound } from "./fixtures/signed-close.ts";
import { MESSAGES as M } from "./messages.ts";
import { checkSignedActions } from "./signed-actions-check.ts";

const closed = (signed = {}) => {
  const round = closedRound(3, signed);
  return shown(
    checkSignedActions(
      round.evidence,
      round.pins,
      round.created,
      true,
      surviving(3),
      CLOSED_PAYOUT,
    ),
  ).item;
};

describe("check 10's display of the close authorization", () => {
  it("a matched statement: its comparisons, the completeness statement, no label", () => {
    const item = closed();
    const names = [...item.querySelectorAll(".vp-comparison__name")].map(
      n => n.textContent,
    );
    expect(names).toEqual(
      expect.arrayContaining([
        expect.stringContaining(M["actions.closeSignature"]),
        expect.stringContaining(M["actions.closeLast"]),
        expect.stringContaining(M["actions.closePayout"]),
        expect.stringContaining(M["actions.closeExpired"]),
      ]),
    );
    expect(item.textContent).toContain(M["actions.closeStatement"]);
    expect(item.textContent).not.toContain(M["actions.completeness"]);
    // The one field the page cannot recompute is shown as not checked.
    expect(item.textContent).toContain(M["actions.closeResultHash"]);
  });

  it("a mismatch shows the failing comparison and neither statement", () => {
    const item = closed({ expired: true });
    expect(item.textContent).not.toContain(M["actions.closeStatement"]);
    expect(item.textContent).not.toContain(M["actions.statement"]);
    expect(item.textContent).toContain(M["actions.closeExpired"]);
  });

  it("no close authorization: the label, never the statement", () => {
    const round = ephemeralRound(3);
    const { item } = shown(
      checkSignedActions(
        round.evidence,
        round.pins,
        round.created,
        true,
        surviving(3),
      ),
    );
    expect(item.textContent).toContain(M["actions.completeness"]);
    expect(item.textContent).not.toContain(M["actions.closeStatement"]);
  });
});
