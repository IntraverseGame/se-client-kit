// @vitest-environment jsdom
// VT-19 (V-6, V-8, V-12 item 7, #290): what the page shows for a round of more
// than one step. V-6 shows its result and the payout check 7 recomputed,
// labelled as the game's full payout, never the credit, with check 7's own
// comparisons and note; V-8's `payout-not-recomputed` says check 7 says why.

import { describe, expect, it } from "vitest";

import { compare, settled } from "./check-result.ts";
import { evidence, report } from "./fixtures/page.ts";
import { mount } from "./fixtures/render.ts";
import { MESSAGES as M } from "./messages.ts";

const steps = evidence({
  payout: { formatted: "21820 EUR", value: 2_182_000n, unit: "EUR" },
  terms: [
    { options: 3, losers: 1, next: [1] },
    { options: 3, losers: 1, next: [2] },
    { options: 4, losers: 1, next: [] },
  ],
});

describe("a round of more than one step that reads matches", () => {
  const seven = settled(
    7,
    [
      compare("status", "won", "won"),
      compare("payout", "21820 EUR", "21820 EUR"),
    ],
    { note: M["payout.isFull"] },
  );

  it("shows its result and its payout as the game's full payout, with what check 7 compared", () => {
    const ui = mount();
    ui.show({
      kind: "report",
      report: report({ kind: "matches" }, { evidence: steps, checks: [seven] }),
    });
    expect(ui.heading()).toBe(M["matches.heading"]);
    expect(ui.text()).toContain(`${M["round.result"]}${M["result.won"]}`);
    expect(ui.text()).toContain(`${M["round.payoutFull"]}21820 EUR`);
    expect(ui.text()).not.toContain(M["round.shapeOneStep"]);
    expect(ui.text()).toContain(M["payout.isFull"]);
    expect(ui.text()).toContain("payout");
    expect(ui.text()).toContain("21820 EUR");
  });

  it("says the same of a Coin Flip round's payout", () => {
    const ui = mount();
    ui.show({ kind: "report", report: report({ kind: "matches" }) });
    expect(ui.text()).toContain(M["round.payoutFull"]);
  });
});

describe("V-8's payout-not-recomputed for a round of more than one step", () => {
  it("says check 7 says why, that the played path is the signed one, and offers no retry", () => {
    const ui = mount();
    ui.show({
      kind: "report",
      report: report(
        { kind: "not-recomputable", reason: "payout-not-recomputed" },
        { evidence: steps },
      ),
    });
    expect(ui.heading()).toBe(M["payoutNotRecomputed.heading"]);
    expect(ui.text()).toContain(
      "did not recompute the payout or the won, lost",
    );
    expect(ui.text()).toContain("(check 7 says why)");
    expect(ui.text()).toContain("signed path, checked by check 10");
    expect(ui.text()).not.toContain(M["action.checkAgain"]);
    expect(ui.text()).toContain(
      `${M["round.payout"]} (${M["round.asReported"]})`,
    );
  });
});
