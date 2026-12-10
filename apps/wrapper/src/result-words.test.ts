// T-52 (#246): a finished round's result is worded from its net outcome (W-31,
// W-57's result row, W-47, W-60): its `payout` against the bet the round
// staked, both in base units compared as a `bigint`, never from a multiplier.
// "You lost" at 0, whatever the stake; otherwise "You won" only when the payout
// is above the stake, "Bet returned" when it equals it, and "Part of your bet
// returned" when it is below it. Each with its icon and text alternative, the
// payout as its `formatted`, and the state edge's flash only on a win. Without
// the stake (a round the shell does not hold) or the payout, a `lost` round
// reads "You lost" and a `won` one "Round over", with no verdict. Wired to
// a scripted session, the stake is the shell's `RoundState.bet`.

import { describe, expect, it } from "vitest";

import { allText, mount, statusHeading } from "./fixtures/app.ts";
import { validSnapshot } from "./fixtures/fake-session.ts";
import { snapshotVector } from "./fixtures/vectors.ts";
import { round, wired } from "./fixtures/wired.ts";
import { messagesFor } from "./messages.ts";
import { type Result, resultOf } from "./round-amounts.ts";
import type { RoundCheck, ShownAmount, SnapshotInput } from "./round-input.ts";

const m = messagesFor("en").messages;

const eur = (value: string, formatted: string): ShownAmount => ({
  value,
  decimals: 2,
  unit: "EUR",
  formatted,
});

/** A held round's check that staked `value` EUR base units. */
const staked = (value: string, unit = "EUR"): RoundCheck => ({
  verdict: "ready",
  outOfSync: false,
  cashOutOffered: false,
  bet: { value, unit },
});

/** The book round at `status` that paid `payout`. */
const book = (
  status: "won" | "lost",
  payout: ShownAmount | undefined,
): SnapshotInput => {
  const { payout: _payout, ...rest } = snapshotVector("book-playback-won-rtp");
  return { ...rest, status, ...(payout === undefined ? {} : { payout }) };
};

const shown = (snapshot: SnapshotInput, check?: RoundCheck) => {
  const ui = mount();
  ui.app.accept(
    check === undefined
      ? { kind: "snapshot", snapshot }
      : { kind: "snapshot", snapshot, check },
    "poll",
  );
  return ui;
};

const iconLabel = (host: HTMLElement): string | null | undefined =>
  host.querySelector(".se-status h1 .se-icon")?.getAttribute("aria-label");

const edge = (host: HTMLElement): string | undefined =>
  host.querySelector<HTMLElement>(".se-bar")?.dataset["edge"];

describe("resultOf (W-31): the payout against the stake, as bigints", () => {
  it.each<[string, "won" | "lost", string, string, Result]>([
    ["above the stake", "won", "21", "20", "won"],
    ["equal to the stake", "won", "20", "20", "bet-returned"],
    ["below the stake (×0.5 of 0.20)", "won", "10", "20", "part-returned"],
    ["one base unit below the stake", "won", "19", "20", "part-returned"],
    ["zero", "won", "0", "20", "lost"],
    ["below the stake on lost", "lost", "97", "100", "part-returned"],
    ["zero on lost", "lost", "0", "100", "lost"],
    ["zero on a zero stake", "won", "0", "0", "lost"],
    ["above a zero stake", "won", "1", "0", "won"],
    [
      "above 2^53, one base unit above the stake",
      "won",
      "9007199254740993",
      "9007199254740992",
      "won",
    ],
  ])("%s", (_name, status, payout, stake, result) => {
    expect(
      resultOf(
        { status, payout: eur(payout, "") },
        { value: stake, unit: "EUR" },
      ),
    ).toBe(result);
  });

  it("a round is settled, whatever its status, when the stake, the payout, or a comparable unit is missing", () => {
    const payout = eur("10", "€0.10");
    const stake = { value: "20", unit: "EUR" };
    expect(resultOf({ status: "won", payout })).toBe("settled");
    expect(resultOf({ status: "lost", payout })).toBe("settled");
    expect(resultOf({ status: "lost" }, stake)).toBe("settled");
    expect(resultOf({ status: "lost", payout: eur("0", "") })).toBe("lost");
    expect(resultOf({ status: "won" }, stake)).toBe("settled");
    expect(resultOf({ status: "won", payout }, { ...stake, unit: "USD" })).toBe(
      "settled",
    );
    expect(
      resultOf({ status: "won", payout }, { ...stake, value: "2.0" }),
    ).toBe("settled");
    expect(
      resultOf({ status: "won", payout: { ...payout, value: "-1" } }, stake),
    ).toBe("settled");
  });

  it("a free bet is worded from its credit alone, never against the stake (W-31, #280)", () => {
    const stake = { value: "100", unit: "EUR" };
    const free = (status: "won" | "lost", payout: string): Result | undefined =>
      resultOf({ status, payout: eur(payout, "") }, stake, true);
    expect(free("won", "200")).toBe("won");
    expect(free("won", "145")).toBe("won");
    expect(free("won", "45")).toBe("won");
    expect(free("won", "100")).toBe("won");
    expect(free("won", "1")).toBe("won");
    expect(free("won", "0")).toBe("lost");
    expect(free("lost", "0")).toBe("lost");
    expect(free("lost", "45")).toBe("won");
    // The stake and its unit play no part.
    expect(
      resultOf({ status: "won", payout: eur("45", "") }, undefined, true),
    ).toBe("won");
    // Without a payout, or one that is not base units, no verdict.
    expect(resultOf({ status: "won" }, stake, true)).toBe("settled");
    expect(
      resultOf({ status: "lost", payout: eur("-1", "") }, stake, true),
    ).toBe("settled");
  });

  it("has no result on any other status", () => {
    for (const status of [
      "idle",
      "starting",
      "active",
      "resolving",
      "canceled",
    ] as const) {
      expect(
        resultOf({ status }, { value: "20", unit: "EUR" }),
      ).toBeUndefined();
    }
  });
});

/** The outcome the result's amount is coloured by (`data-result`). */
const colour = (host: HTMLElement): string | undefined =>
  host.querySelector<HTMLElement>(".se-status .se-amount")?.dataset["result"];

describe("the result row (W-57, W-47, W-60)", () => {
  it("above the stake: You won, the win icon, the payout, and the edge's flash", () => {
    const ui = shown(book("won", eur("194", "€1.94")), staked("100"));
    expect(statusHeading(ui.host)).toBe(m["status.won"]);
    expect(iconLabel(ui.host)).toBe(m["icon.win"]);
    expect(allText(ui.host)).toContain(`${m["label.payout"]} +€1.94`);
    expect(colour(ui.host)).toBe("won");
    expect(edge(ui.host)).toBe("won");
  });

  it("equal to the stake: Bet returned, the information icon, the payout, no flash", () => {
    const ui = shown(book("won", eur("20", "€0.20")), staked("20"));
    expect(statusHeading(ui.host)).toBe(m["status.betReturned"]);
    expect(iconLabel(ui.host)).toBe(m["icon.info"]);
    expect(allText(ui.host)).toContain(`${m["label.payout"]} +€0.20`);
    expect(colour(ui.host)).toBe("bet-returned");
    expect(allText(ui.host)).not.toContain(m["status.won"]);
    expect(edge(ui.host)).toBe("none");
  });

  it("below the stake: Part of your bet returned, the loss icon, the payout, no flash", () => {
    // The book round of #246: ×0.5 on a €0.20 stake pays €0.10.
    const ui = shown(book("won", eur("10", "€0.10")), staked("20"));
    expect(statusHeading(ui.host)).toBe(m["status.partReturned"]);
    expect(iconLabel(ui.host)).toBe(m["icon.loss"]);
    expect(allText(ui.host)).toContain(`${m["label.payout"]} +€0.10`);
    expect(colour(ui.host)).toBe("part-returned");
    expect(allText(ui.host)).not.toContain(m["status.won"]);
    expect(edge(ui.host)).toBe("none");
  });

  it("zero: announces loss and displays the zero payout", () => {
    const ui = shown(book("lost", eur("0", "€0.00")), staked("20"));
    expect(statusHeading(ui.host)).toBe(m["status.lost"]);
    expect(colour(ui.host)).toBe("lost");
    expect(iconLabel(ui.host)).toBe(m["icon.loss"]);
    expect(allText(ui.host)).toContain(`${m["label.payout"]} €0.00`);
    expect(edge(ui.host)).toBe("none");
  });

  it("zero on a `won` Snapshot: the paid amount and the loss outcome", () => {
    const ui = shown(book("won", eur("0", "€0.00")), staked("20"));
    expect(statusHeading(ui.host)).toBe(m["status.lost"]);
    expect(allText(ui.host)).toContain(`${m["label.payout"]} €0.00`);
    expect(edge(ui.host)).toBe("none");
  });

  it("a round the shell does not hold: no verdict, the payout, the information icon, no flash", () => {
    // ×0.5 of €0.20 reads the same here as a win of €0.10 would: no stake, no
    // "You won" (#246).
    const ui = shown(book("won", eur("10", "€0.10")));
    expect(statusHeading(ui.host)).toBe(m["status.settled"]);
    expect(iconLabel(ui.host)).toBe(m["icon.info"]);
    expect(allText(ui.host)).toContain(`${m["label.payout"]} +€0.10`);
    expect(allText(ui.host)).not.toContain(m["status.won"]);
    expect(edge(ui.host)).toBe("none");
  });

  it("a round the shell does not hold, paid nothing: You lost", () => {
    const ui = shown(book("won", eur("0", "€0.00")));
    expect(statusHeading(ui.host)).toBe(m["status.lost"]);
  });
});

describe("the stake from the session (W-31, `RoundState.bet`)", () => {
  it("words a held book round from the bet the shell's round state gives", async () => {
    // The vector's book round, paying €0.10 on a €0.20 stake (#246).
    const snapshot = Object.assign(validSnapshot("book-playback-won-rtp"), {
      payout: { ...eur("10", "€0.10"), normalized: 0.1 },
    });
    const ui = await wired(fake => {
      fake.reads.push({ kind: "snapshot", snapshot });
      fake.setRound(
        round({
          roundId: String(snapshot.roundId),
          bet: { value: "20", unit: "EUR" },
        }),
      );
    });
    expect(statusHeading(ui.host)).toBe(m["status.partReturned"]);
    expect(iconLabel(ui.host)).toBe(m["icon.loss"]);
    expect(edge(ui.host)).toBe("none");
  });
});

describe("a free bet's result row (W-31, W-47, W-60, #280)", () => {
  /** A free bet's check: the grant's stake is the bet, 100 EUR base units. */
  const free: RoundCheck = { ...staked("100"), grantId: "grant-1" };

  it("a win above the stake: You won, the win icon, the credit, and the edge's flash", () => {
    const ui = shown(book("won", eur("200", "€2.00")), free);
    expect(statusHeading(ui.host)).toBe(m["status.won"]);
    expect(iconLabel(ui.host)).toBe(m["icon.win"]);
    expect(allText(ui.host)).toContain(`${m["label.payout"]} +€2.00`);
    expect(edge(ui.host)).toBe("won");
  });

  it("a credit below the stake: You won, not Part of your bet returned", () => {
    const ui = shown(book("won", eur("45", "€0.45")), free);
    expect(statusHeading(ui.host)).toBe(m["status.won"]);
    expect(iconLabel(ui.host)).toBe(m["icon.win"]);
    expect(allText(ui.host)).toContain(`${m["label.payout"]} +€0.45`);
    expect(allText(ui.host)).not.toContain(m["status.partReturned"]);
    expect(edge(ui.host)).toBe("won");
  });

  it("a credit equal to the stake: You won, not Bet returned", () => {
    const ui = shown(book("won", eur("100", "€1.00")), free);
    expect(statusHeading(ui.host)).toBe(m["status.won"]);
    expect(allText(ui.host)).not.toContain(m["status.betReturned"]);
    expect(edge(ui.host)).toBe("won");
  });

  it("a free-bet loss: the loss icon and zero credit", () => {
    const ui = shown(book("lost", eur("0", "€0.00")), free);
    expect(statusHeading(ui.host)).toBe(m["status.lost"]);
    expect(iconLabel(ui.host)).toBe(m["icon.loss"]);
    expect(allText(ui.host)).toContain(`${m["label.payout"]} €0.00`);
    expect(edge(ui.host)).toBe("none");
  });

  it("a `won` round whose credit is 0: You lost, no flash", () => {
    const ui = shown(book("won", eur("0", "€0.00")), free);
    expect(statusHeading(ui.host)).toBe(m["status.lost"]);
    expect(iconLabel(ui.host)).toBe(m["icon.loss"]);
    expect(edge(ui.host)).toBe("none");
  });

  it("words a held round from the grant the shell's round state gives", async () => {
    const snapshot = Object.assign(validSnapshot("book-playback-won-rtp"), {
      payout: { ...eur("45", "€0.45"), normalized: 0.45 },
    });
    const ui = await wired(fake => {
      fake.reads.push({ kind: "snapshot", snapshot });
      fake.setRound(
        round({
          roundId: String(snapshot.roundId),
          bet: { value: "100", unit: "EUR" },
          grantId: "grant-1",
        }),
      );
    });
    expect(statusHeading(ui.host)).toBe(m["status.won"]);
    expect(edge(ui.host)).toBe("won");
  });
});
