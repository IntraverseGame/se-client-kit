// @vitest-environment jsdom
// VT-17's display (V-23, V-14): check 10 under its heading "Signed actions",
// each item's comparison in every case, at most 100 action rows with the count
// of the omitted ones, and the statement that the round's action key signed the
// actions only when the check matches. The page never says the player signed.

import { describe, expect, it } from "vitest";

import type { CheckResult } from "./check-result.ts";
import { checks, report } from "./fixtures/page.ts";
import { mount } from "./fixtures/render.ts";
import {
  ephemeralRound,
  type SignedRound,
  signatureOf,
  vectorRounds,
  withAction,
  withActions,
} from "./fixtures/signed-actions.ts";
import { MESSAGES as M } from "./messages.ts";
import {
  checkSignedActions,
  MAX_DISPLAYED_ACTIONS,
} from "./signed-actions-check.ts";
import { MAX_ACTIONS } from "./signed-path.ts";

const check10 = (
  round: SignedRound,
  evidence = round.evidence,
  losers?: readonly (readonly number[])[],
): CheckResult =>
  checkSignedActions(evidence, round.pins, round.created, true, losers);

/** Check 7's losers when every one of `count` picks survives (tile 2 loses). */
const surviving = (count: number): number[][] =>
  Array.from({ length: count }, () => [2]);

const shown = (result: CheckResult) => {
  const ui = mount();
  ui.show({
    kind: "report",
    report: report(
      result.status === "mismatch"
        ? { kind: "mismatch", failed: [10] }
        : { kind: "matches" },
      { checks: [...checks(), result] },
    ),
  });
  const item = [...ui.host.querySelectorAll<HTMLElement>(".vp-check")].find(i =>
    i.querySelector("h3")?.textContent.includes("10. Signed actions"),
  );
  if (item === undefined) throw new TypeError("no check 10 in the page");
  return { ui, item };
};

const STATEMENT = M["actions.statement"];
const rowsOf = (item: HTMLElement): readonly Element[] => [
  ...item.querySelectorAll("ol.vp-actions > li"),
];
const worked = vectorRounds()[0] as SignedRound;
const filler = (count: number, base: SignedRound) =>
  withActions(base, actions => {
    actions.length = 0;
    for (let sequence = 1; sequence <= count; sequence += 1) {
      actions.push({
        sequence,
        kind: "action",
        action: `pick row 0 tile ${String(sequence % 2)}`,
        path: [0],
        previous: `0x${"00".repeat(32)}`,
        signature: `0x${"11".repeat(65)}`,
      });
    }
  });

describe("check 10's display", () => {
  it("shows the statement and the key in full only when the check matches", () => {
    const round = ephemeralRound(3);
    const { item } = shown(check10(round, round.evidence, surviving(3)));
    expect(item.querySelector("h3")?.textContent).toContain(
      `10. Signed actions: ${M["check.matches"]}`,
    );
    expect(item.textContent).toContain(STATEMENT);
    expect(
      [...item.querySelectorAll("code")].map(c => c.textContent),
    ).toContain(
      round.evidence.createRoundAuth?.newRound.actionKey.toLowerCase(),
    );
    expect(item.textContent).not.toMatch(/player signed/iu);
    expect(rowsOf(item)).toHaveLength(3);
    expect(item.textContent).toContain(M["actions.signedByKey"]);
  });

  it("items 1 to 9 matching: the statement, the path played, item 8's comparison, the list's completeness not checked", () => {
    const round = ephemeralRound(3);
    const { item, ui } = shown(check10(round, round.evidence, surviving(3)));
    expect(item.querySelector("h3")?.textContent).toContain(
      `10. Signed actions: ${M["check.matches"]}`,
    );
    expect(item.textContent).toContain(STATEMENT);
    const names = [...item.querySelectorAll(".vp-comparison__name")];
    expect(names).toHaveLength(9);
    expect(names.every(n => n.textContent.endsWith(M["check.matches"]))).toBe(
      true,
    );
    expect(names.some(n => n.textContent.includes(M["actions.item8"]))).toBe(
      true,
    );
    // The path the signed actions played, node and option of each step.
    const played = [...item.querySelectorAll("ol.vp-played > li")];
    expect(played.map(li => li.textContent)).toEqual([
      "node 0, option 1",
      "node 1, option 0",
      "node 2, option 1",
    ]);
    // Item 8 ran: it is a comparison, not a "not checked" line.
    expect(item.textContent).not.toContain(M["actions.noLosers"]);
    expect(item.textContent).toContain(M["actions.completeness"]);
    expect(item.textContent).not.toContain(M["actions.needsItems"]);
    // The end of the actions, as information only.
    expect(item.textContent).toContain(M["actions.endSurvived"]);
    expect(item.textContent).toContain(M["actions.endNote"]);
    expect(ui.heading()).toBe(M["matches.heading"]);
  });

  it("a violation of the closing rules shows item 8's two values and no statement", () => {
    const round = ephemeralRound(3);
    // Pick 2 (tile 0) loses, and a third action follows it.
    const { item } = shown(check10(round, round.evidence, [[2], [0], [2]]));
    expect(item.querySelector("h3")?.textContent).toContain(
      `10. Signed actions: ${M["check.mismatch"]}`,
    );
    expect(item.textContent).not.toContain(STATEMENT);
    expect(item.textContent).toContain(`${M["actions.item8"]}, action 3`);
    expect(item.textContent).toContain(
      `${M["actions.afterLosingPick"]} (action 2)`,
    );
  });

  it("an action outside the grammar: not checked, no statement, items 5 to 9 say why, rows shown", () => {
    const outside = vectorRounds().find(
      r => r.name === "unchecked-cap",
    ) as SignedRound;
    const { item } = shown(check10(outside));
    expect(item.querySelector("h3")?.textContent).toContain(
      `10. Signed actions: ${M["check.notChecked"]}`,
    );
    expect(item.textContent).not.toContain(STATEMENT);
    expect(item.textContent).toContain(
      `${M["actions.item5"]}: ${M["actions.outsideGrammar"]} (action 1)`,
    );
    for (const key of [
      "actions.item6",
      "actions.item7",
      "actions.item9",
    ] as const) {
      expect(item.textContent).toContain(
        `${M[key]}: ${M["actions.needsItems"]}`,
      );
    }
    expect(item.querySelector("ol.vp-played")).toBeNull();
    expect(rowsOf(item)).toHaveLength(1);
    expect(rowsOf(item)[0]?.textContent).toContain("spin");
  });

  it("a body with no replay: item 9 is not checked, the check is not checked, no statement", () => {
    const { item } = shown(
      check10(worked, { ...worked.evidence, hasReplay: false }),
    );
    expect(item.querySelector("h3")?.textContent).toContain(
      `10. Signed actions: ${M["check.notChecked"]}`,
    );
    expect(item.textContent).not.toContain(STATEMENT);
    expect(item.textContent).toContain(
      `${M["actions.item9"]}: ${M["actions.noReplay"]}`,
    );
    // The path itself was read from the signed actions.
    expect(item.querySelectorAll("ol.vp-played > li")).toHaveLength(3);
  });

  it("the signed path is capped at 100 steps, with the rest counted", () => {
    const round = ephemeralRound(130);
    const { item } = shown(check10(round));
    expect(item.querySelectorAll("ol.vp-played > li")).toHaveLength(
      MAX_DISPLAYED_ACTIONS,
    );
    expect(item.textContent).toContain(`${M["actions.omittedSteps"]} 30`);
  });

  it("a mismatch shows the failing comparison and its two values, and no statement", () => {
    const { item, ui } = shown(
      check10(worked, withAction(worked, 1, { sequence: 9 })),
    );
    expect(item.querySelector("h3")?.textContent).toContain(
      M["check.mismatch"],
    );
    expect(item.textContent).not.toContain(STATEMENT);
    expect(
      item.querySelector(".vp-comparison--mismatch")?.textContent,
    ).toContain("action 2");
    expect(ui.heading()).toBe(M["mismatch.heading"]);
  });

  it("another signer's row names both addresses", () => {
    const round = ephemeralRound(2);
    const other = ephemeralRound(2);
    const { item } = shown(
      check10(
        round,
        withAction(round, 0, { signature: signatureOf(other, 0) }),
      ),
    );
    const [first, second] = rowsOf(item);
    expect(first?.textContent).toContain(M["actions.signedByOther"]);
    expect(first?.textContent).toContain(
      round.evidence.createRoundAuth?.newRound.actionKey.toLowerCase(),
    );
    expect(second?.textContent).toContain(M["actions.signedByKey"]);
  });

  it.each([
    [101, 1],
    [250, 150],
    [MAX_ACTIONS + 1, MAX_ACTIONS + 1 - MAX_DISPLAYED_ACTIONS],
  ])(
    "a list of %i actions renders 100 rows and counts %i omitted",
    (count, omitted) => {
      const round = worked;
      const { item } = shown(check10(round, filler(count, round)));
      expect(rowsOf(item)).toHaveLength(MAX_DISPLAYED_ACTIONS);
      expect(item.textContent).toContain(
        `${M["actions.omitted"]} ${String(omitted)}`,
      );
      expect(item.textContent).not.toContain(STATEMENT);
    },
  );

  it("a list of 1001 is not checked for the limit, unauthenticated, with its heading", () => {
    const { item } = shown(check10(worked, filler(MAX_ACTIONS + 1, worked)));
    expect(item.querySelector("h3")?.textContent).toContain(
      `10. Signed actions: ${M["check.notChecked"]}`,
    );
    expect(item.textContent).toContain(M["actions.overLimit"]);
    expect(item.textContent).toContain(M["actions.unauthenticated"]);
    expect(item.textContent).toContain(M["actions.item8"]);
  });

  it("a list of exactly 100 omits nothing", () => {
    const { item } = shown(check10(worked, filler(100, worked)));
    expect(rowsOf(item)).toHaveLength(100);
    expect(item.textContent).not.toContain(M["actions.omitted"]);
  });

  it("an empty list is not checked: no rows, no statement", () => {
    const { item } = shown(check10(worked, filler(0, worked)));
    expect(item.textContent).toContain(M["actions.none"]);
    expect(rowsOf(item)).toHaveLength(0);
    expect(item.textContent).not.toContain(STATEMENT);
  });

  it("a failing item beyond row 100 still names its sequence", () => {
    const round = ephemeralRound(130);
    const { item } = shown(
      check10(
        round,
        withAction(round, 124, { signature: `0x${"11".repeat(65)}` }),
      ),
    );
    expect(rowsOf(item)).toHaveLength(MAX_DISPLAYED_ACTIONS);
    expect(
      item.querySelector(".vp-comparison--mismatch")?.textContent,
    ).toContain("action 125");
  });

  it("renders an action's text as text, never as markup, in an ordered list", () => {
    const { item } = shown(
      check10(
        worked,
        withAction(worked, 0, { action: "<img src=x onerror=alert(1)>" }),
      ),
    );
    expect(item.querySelector("img")).toBeNull();
    expect(
      item.querySelector("ol.vp-actions")?.getAttribute("aria-label"),
    ).toBe(M["actions.heading"]);
    expect(rowsOf(item)[0]?.querySelector("code")?.textContent).toBe(
      "<img src=x onerror=alert(1)>",
    );
  });

  it("a round that has not ended shows check 10 waiting, with no rows", () => {
    const { item } = shown(
      checkSignedActions(worked.evidence, worked.pins, worked.created, false),
    );
    expect(item.textContent).toContain(M["actions.waits"]);
    expect(rowsOf(item)).toHaveLength(0);
  });
});
