// V-6a: a "matches" says what the page did not authenticate. While check 10's
// items 5 to 9 are not built, a won or lost round's pick is the replay's, and a
// canceled round is authenticated only by a signed cancel that the round's key
// made, as the only action of its check 10.

import { describe, expect, it } from "vitest";

import { type CheckId, type CheckResult, notChecked } from "./check-result.ts";
import { evidenceOf, validSnapshot } from "./fixtures/rounds.ts";
import { verdictOf } from "./verify-round.ts";

const ok = (id: CheckId): CheckResult => ({
  id,
  title: `check ${String(id)}`,
  status: "matches",
  comparisons: [],
});
const ALL: readonly CheckId[] = [1, 2, 3, 4, 5, 6, 7];
const passing = (): CheckResult[] => ALL.map(id => ok(id));

const round = (status: string) => {
  const snapshot = validSnapshot("coinflip-active-ready-hash");
  snapshot["status"] = status;
  return evidenceOf(snapshot);
};

type Row = NonNullable<CheckResult["actions"]>["rows"][number];
const withRows = (rows: readonly Row[]): CheckResult => ({
  ...notChecked(10, "n"),
  actions: { key: "0xab", total: rows.length, rows, unchecked: [] },
});
const row = (signedBy: Row["signedBy"], kind: Row["kind"] = "cancel"): Row => ({
  sequence: 1,
  kind,
  text: "cancel",
  signedBy,
});

describe("a won or lost round's pick", () => {
  it.each(["won", "lost"])(
    "is not authenticated while check 10 is not checked: %s",
    async status => {
      const verdict = verdictOf(await round(status), [
        ...passing(),
        notChecked(10, "n"),
      ]);
      expect(verdict).toEqual({ kind: "matches", unsigned: "pick" });
    },
  );

  it("is not qualified once check 10 matched", async () => {
    const verdict = verdictOf(await round("won"), [...passing(), ok(10)]);
    expect(verdict).toEqual({ kind: "matches" });
    expect(verdict).not.toHaveProperty("unsigned", "pick");
  });
});

describe("a canceled round", () => {
  const CANCEL = { kind: "matches", unsigned: "cancel" };

  it.each<[string, CheckResult | undefined]>([
    ["without check 10", undefined],
    ["with check 10 not checked and no row", notChecked(10, "n")],
    ["with an empty list", withRows([])],
    ["with a cancel another key signed", withRows([row("other")])],
    ["with a cancel that was not authenticated", withRows([row("unchecked")])],
    [
      "with a signed action that is not a cancel",
      withRows([row("key", "action")]),
    ],
    [
      "with a signed cancel beside another action",
      withRows([row("key"), row("key")]),
    ],
  ])("is not authenticated %s", async (_, check10) => {
    const checks = [...passing(), ...[check10].filter(c => c !== undefined)];
    expect(verdictOf(await round("canceled"), checks)).toEqual(CANCEL);
  });

  it("is authenticated by a cancel the round's key signed, as its only action", async () => {
    const verdict = verdictOf(await round("canceled"), [
      ...passing(),
      withRows([row("key")]),
    ]);
    expect(verdict).toEqual({ kind: "matches" });
    expect(verdict).not.toHaveProperty("unsigned", "cancel");
  });
});
