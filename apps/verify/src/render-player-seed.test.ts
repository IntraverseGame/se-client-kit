// @vitest-environment jsdom
// V-37, V-38, V-14: what the page says of a `player-seed` round: a match
// qualified by the checks that could not be run (named, with their titles), a
// round whose result was not recomputed, a rule set the page does not know, a
// disagreement of the evidence and the engine (the failed check named), and
// the link's unreadable evidence; each with its heading, its text, and the
// checks' rows as an ordered list with a text status beside every icon.

import { describe, expect, it } from "vitest";

import { CHECK_TITLES, type CheckResult } from "./check-result.ts";
import { evidence, report } from "./fixtures/page.ts";
import { mount } from "./fixtures/render.ts";
import { MESSAGES as M } from "./messages.ts";
import type { Verdict } from "./round-report.ts";

const row = (
  id: CheckResult["id"],
  status: CheckResult["status"],
  note?: string,
): CheckResult => ({
  id,
  title: CHECK_TITLES[id],
  status,
  comparisons: [],
  ...(note === undefined ? {} : { note }),
});

const shown = (
  verdict: Verdict,
  over: Parameters<typeof report>[1] = {},
  link?: "unreadable",
) => {
  const ui = mount();
  ui.show({
    kind: "report",
    report: {
      ...report(verdict, over),
      ...(link === undefined ? {} : { link }),
    },
  });
  return ui;
};

describe("a player-seed round's report", () => {
  it("names the checks that qualify a match, by number and title", () => {
    const ui = shown(
      { kind: "matches", unrun: [14, 19, 20] },
      {
        checks: [
          row(12, "matches"),
          row(14, "matches"),
          row(19, "not-checked"),
          row(
            20,
            "not-checked",
            "Record not checked: this page's configuration names no record endpoint.",
          ),
        ],
      },
    );
    expect(ui.heading()).toBe(
      "This round matches its evidence, but not every check ran: Seed parts (check 14), Evidence (check 19), Record (check 20)",
    );
    expect(ui.text()).toContain("Seed parts (check 14), Evidence (check 19)");
    expect(ui.text()).toContain(
      "Record not checked: this page's configuration names no record endpoint.",
    );
  });

  it("says nothing of qualification for a match with every check run", () => {
    const ui = shown({ kind: "matches" }, { checks: [row(12, "matches")] });
    expect(ui.text()).not.toContain(M["matchesPartial.heading"]);
  });

  it("says a result was not recomputed, with no retry", () => {
    const ui = shown(
      { kind: "not-recomputable", reason: "player-seed-result" },
      {
        checks: [
          row(
            16,
            "not-checked",
            "The engine published no secret for this round.",
          ),
        ],
      },
    );
    expect(ui.heading()).toBe(M["playerSeedResult.heading"]);
    expect(ui.text()).toContain(M["playerSeedResult.text"]);
    expect(ui.controls()).toEqual([]);
  });

  it("says a rule set is not known, naming it", () => {
    const ui = shown(
      { kind: "not-recomputable", reason: "unknown-rule-set" },
      {
        evidence: evidence({ startRule: "later" }),
        checks: [row(1, "matches")],
      },
    );
    expect(ui.heading()).toBe(M["unknownRuleSet.heading"]);
    expect(ui.text()).toContain(`${M["unknownRuleSet.text"]} later`);
  });

  it("names a failed Evidence check in the alert, in the one list of checks", () => {
    const ui = shown(
      { kind: "mismatch", failed: [19] },
      {
        checks: [
          row(1, "matches"),
          {
            ...row(19, "mismatch"),
            comparisons: [
              {
                name: "rule set",
                recomputed: "player-seed",
                evidence: "block",
                matches: false,
              },
            ],
          },
        ],
      },
    );
    expect(ui.alert()).toContain("19. Evidence");
    expect(ui.host.querySelectorAll("ol.vp-checks > li")).toHaveLength(2);
    // Every icon has a text status beside it (V-14).
    const heading = ui.host.querySelector(
      ".vp-check--mismatch h3",
    )?.textContent;
    expect(heading).toContain(`${CHECK_TITLES[19]}:`);
    expect(heading).toContain(M["check.mismatch"]);
  });

  it("says the link's evidence was unreadable, as text", () => {
    const ui = shown(
      { kind: "matches", unrun: [14, 19, 20] },
      { checks: [row(19, "not-checked")] },
      "unreadable",
    );
    expect(ui.text()).toContain(M["evidence.unreadable"]);
  });
});
