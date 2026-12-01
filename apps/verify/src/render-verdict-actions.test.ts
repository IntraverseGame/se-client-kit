// @vitest-environment jsdom
// VT-17's verdict texts (V-6, V-8, V-23): V-6 says the round's action key signed
// the actions, never that the player did, what it checked of the closing rules,
// and that the list's completeness was not checked; V-8's `actions-not-checked` says the
// signed actions were not checked, offers no retry, and labels the result as
// the verify API's.

import { describe, expect, it } from "vitest";

import { report } from "./fixtures/page.ts";
import { mount } from "./fixtures/render.ts";
import { MESSAGES as M } from "./messages.ts";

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
