// @vitest-environment jsdom
// VT-17's verdict texts (V-6, V-8, V-23): V-6 says the round's action key signed
// the actions, never that the player did, what it checked of the closing rules,
// and that the list's completeness was not checked; V-8's `actions-not-checked` says the
// signed actions were not checked, offers no retry, and labels the result as
// the verify API's.

import { describe, expect, it } from "vitest";

import { checks, report } from "./fixtures/page.ts";
import { mount } from "./fixtures/render.ts";
import { CLOSED_PAYOUT, closedRound } from "./fixtures/signed-close.ts";
import { MESSAGES as M } from "./messages.ts";
import { checkSignedActions } from "./signed-actions-check.ts";

/** Check 10 of a round whose close authorization names its last action. */
const closedCheck10 = () => {
  const round = closedRound(3);
  return checkSignedActions(
    round.evidence,
    round.pins,
    round.created,
    true,
    [[2], [2], [2]],
    CLOSED_PAYOUT,
  );
};

describe("the verdict texts of the signed actions", () => {
  it("V-6: says the round's key signed the actions, never the player, and what was not checked", () => {
    const ui = mount();
    ui.show({ kind: "report", report: report({ kind: "matches" }) });
    expect(ui.text()).toContain(M["matches.actions"]);
    expect(ui.text()).not.toMatch(/player signed/iu);
    expect(M["matches.actions"]).toMatch(/complete/u);
    expect(M["matches.actions"]).toMatch(/follows a losing pick/u);
    expect(M["matches.actions"]).toMatch(/any other closing rule/u);
  });

  it("V-6: with the close authorization matched, it says no later action was dropped and drops the completeness sentence", () => {
    const check10 = closedCheck10();
    expect(check10.status).toBe("matches");
    const ui = mount();
    ui.show({
      kind: "report",
      report: report({ kind: "matches" }, { checks: [...checks(), check10] }),
    });
    expect(ui.text()).toContain(M["matches.actionsComplete"]);
    expect(ui.text()).not.toContain(M["matches.actions"]);
    expect(M["matches.actionsComplete"]).toMatch(
      /no later action was dropped/u,
    );
    expect(M["matches.actionsComplete"]).not.toMatch(/is complete/u);
    // The other closing rules and the result hash stay unchecked.
    expect(M["matches.actionsComplete"]).toMatch(/any other closing rule/u);
    expect(M["matches.actionsComplete"]).toMatch(/result hash/u);
    expect(ui.text()).not.toMatch(/player signed/iu);
  });

  it("V-8: payout-not-recomputed says the same of the close authorization, and keeps its other lines", () => {
    const ui = mount();
    ui.show({
      kind: "report",
      report: report(
        { kind: "not-recomputable", reason: "payout-not-recomputed" },
        { checks: [...checks(), closedCheck10()] },
      ),
    });
    expect(ui.text()).toContain(M["payoutNotRecomputed.textComplete"]);
    expect(ui.text()).not.toContain(M["payoutNotRecomputed.text"]);
    expect(M["payoutNotRecomputed.textComplete"]).toMatch(
      /no later action was dropped/u,
    );
    expect(M["payoutNotRecomputed.textComplete"]).toMatch(
      /any other closing rule was not checked/u,
    );
  });

  it("V-8: actions-not-checked says so, has no check-again control, and labels the result as the API's", () => {
    const ui = mount();
    ui.show({
      kind: "report",
      report: report({
        kind: "not-recomputable",
        reason: "actions-not-checked",
      }),
    });
    expect(ui.heading()).toBe(M["actionsNotChecked.heading"]);
    expect(ui.text()).toContain(M["actionsNotChecked.text"]);
    expect(ui.text()).not.toContain(M["action.checkAgain"]);
    expect(ui.text()).not.toContain(M["matches.actions"]);
    expect(ui.text()).toContain(
      `${M["round.result"]} (${M["round.asReported"]})`,
    );
  });
});
