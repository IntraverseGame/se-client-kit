// T-52 (W-31, W-47; changed by the human, 2026-12-09): a `won` or `lost`
// result is neutral, whatever its status, when the Wrapper cannot compare its
// payout with a stake (a round the shell does not hold) or the Snapshot carries
// no payout: "Round over", the information icon, no outcome colour, no flash.
// A known payout of 0 is still a loss, in red with the loss icon.

import { describe, expect, it } from "vitest";

import { allText, mount, statusHeading } from "./fixtures/app.ts";
import { snapshotVector } from "./fixtures/vectors.ts";
import { messagesFor } from "./messages.ts";
import type { RoundCheck, ShownAmount, SnapshotInput } from "./round-input.ts";

const m = messagesFor("en").messages;

const eur = (value: string, formatted: string): ShownAmount => ({
  value,
  decimals: 2,
  unit: "EUR",
  formatted,
});

/** A held round's check that staked `value` EUR base units. */
const staked = (value: string): RoundCheck => ({
  verdict: "ready",
  outOfSync: false,
  cashOutOffered: false,
  bet: { value, unit: "EUR" },
});

/** The book round at `status`, with `payout` when one is given. */
const book = (status: "won" | "lost", payout?: ShownAmount): SnapshotInput => {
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

/** The outcome the result's heading is coloured by (`data-result`). */
const outcome = (host: HTMLElement): string | undefined =>
  host.querySelector<HTMLElement>(".se-status h1")?.dataset["result"];

/** The outcome the result's amount is coloured by, when it shows one. */
const amountOutcome = (host: HTMLElement): string | undefined =>
  host.querySelector<HTMLElement>(".se-status .se-amount")?.dataset["result"];

describe("a result the Wrapper cannot compare (W-31)", () => {
  it("a lost round the shell does not hold, paid something: neutral", () => {
    const ui = shown(book("lost", eur("97", "€0.97")));
    expect(statusHeading(ui.host)).toBe(m["status.settled"]);
    expect(iconLabel(ui.host)).toBe(m["icon.info"]);
    expect(amountOutcome(ui.host)).toBe("settled");
    expect(allText(ui.host)).toContain(`${m["label.payout"]} +€0.97`);
    expect(edge(ui.host)).toBe("none");
  });

  it("a lost round without a payout, its stake held: Round over, neutral", () => {
    const ui = shown(book("lost"), staked("20"));
    expect(statusHeading(ui.host)).toBe(m["status.settled"]);
    expect(iconLabel(ui.host)).toBe(m["icon.info"]);
    expect(outcome(ui.host)).toBe("settled");
    expect(amountOutcome(ui.host)).toBeUndefined();
    expect(edge(ui.host)).toBe("none");
  });

  it("a known payout of 0 without a held stake: a loss, in red", () => {
    const ui = shown(snapshotVector("coinflip-lost-payout-zero"));
    expect(statusHeading(ui.host)).toBe(m["status.lost"]);
    expect(iconLabel(ui.host)).toBe(m["icon.loss"]);
    expect(amountOutcome(ui.host)).toBe("lost");
  });
});
