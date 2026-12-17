// T-6 (component): every `valid/` Snapshot renders without error and in the
// state W-31's status table gives, with no read of a field the UI does not
// list; `closeReason` is shown beside the status (W-33); `won` shows no
// credit wait (W-32); the round id, the verify link, and the next bet after a
// round ends are ended-round.test.ts's (W-39, W-40). Money is the Snapshot's
// `formatted` (W-34, W-48).

import { describe, expect, it } from "vitest";

import { allText, buttonNamed, mount, statusHeading } from "./fixtures/app.ts";
import { SNAPSHOT_VECTORS, snapshotVector } from "./fixtures/vectors.ts";
import { messagesFor } from "./messages.ts";
import type { RoundCheck, RoundStatus, SnapshotInput } from "./round-input.ts";

const m = messagesFor("en").messages;

const HEADING: Readonly<Record<RoundStatus, string>> = {
  idle: m["status.idle"],
  starting: m["status.starting"],
  active: m["status.active"],
  resolving: m["status.resolving"],
  won: m["status.settled"],
  lost: m["status.lost"],
  canceled: m["status.canceled"],
};

/** Without a held stake only a payout of 0 is a loss (W-31). */
const headingOf = (snapshot: SnapshotInput): string =>
  snapshot.status === "lost" && snapshot.payout?.value !== "0"
    ? m["status.settled"]
    : HEADING[snapshot.status];

/** The top-level fields the UI may read (its input type, round-input.ts). */
const READABLE: ReadonlySet<string> = new Set([
  // Only a `se.snapshot/2` Snapshot's `context.autoplay` turns autoplay on
  // (W-61): the shell's `autoplayPolicyOf` reads the schema to know.
  "schema",
  "version",
  "status",
  "closeReason",
  "roundId",
  "context",
  "bet",
  "currentMultiplier",
  "payout",
  // An `active` round's cash-out value, on the cash-out control (W-31).
  "cashOutValue",
  // A book round's RTP line (W-56): only `config.rtp.decimal` below it.
  "presentation",
  "config",
]);

/**
 * Of `config`, the UI reads only a book round's `rtp.decimal` (W-56) and a
 * config round's option counts, for autoplay's strategy (W-61, RFC-010 D).
 */
const CONFIG_READABLE: ReadonlySet<string> = new Set([
  "config",
  "config.rtp",
  "config.rtp.decimal",
  "config.steps",
  "config.steps.length",
  "config.steps.[]",
  "config.steps.[].optionCount",
]);

/**
 * A deep proxy of `value` that records the path of every property read, with
 * array indices written as `[]`.
 */
const recording = <T extends object>(
  value: T,
  reads: Set<string>,
  path = "",
): T =>
  new Proxy(value, {
    get: (target, key, receiver) => {
      const result: unknown = Reflect.get(target, key, receiver);
      if (typeof key !== "string") {
        return result;
      }
      const segment = /^\d+$/u.test(key) ? "[]" : key;
      const next = path === "" ? segment : `${path}.${segment}`;
      reads.add(next);
      return typeof result === "object" && result !== null
        ? recording(result, reads, next)
        : result;
    },
  });

const topLevelOf = (path: string): string => path.split(".")[0] ?? "";

/** The shell's checks of a round it holds and found ready. */
const HELD: RoundCheck = Object.freeze({
  verdict: "ready",
  outOfSync: false,
  cashOutOffered: false,
  cancel: "none",
});

/**
 * `snapshot` rendered as a round the shell holds, ready: an `active` round it
 * does not hold shows the stage's cover instead (W-57).
 */
const rendered = (snapshot: SnapshotInput) => {
  const ui = mount();
  ui.app.accept(
    snapshot.status === "idle"
      ? { kind: "snapshot", snapshot }
      : { kind: "snapshot", snapshot, check: HELD },
    "poll",
  );
  return ui;
};

const statusOfVector = (name: string): RoundStatus =>
  snapshotVector(name).status;

describe("every valid Snapshot vector (T-6, AC3)", () => {
  it("covers all seven statuses", () => {
    expect(new Set(SNAPSHOT_VECTORS.map(name => statusOfVector(name)))).toEqual(
      new Set(Object.keys(HEADING)),
    );
  });

  it.each(SNAPSHOT_VECTORS)("%s renders in its status's state", name => {
    const snapshot = snapshotVector(name);
    const ui = rendered(snapshot);
    expect(statusHeading(ui.host)).toBe(headingOf(snapshot));
    expect(allText(ui.host)).toContain(snapshot.bet.balance.formatted);
  });

  it.each(SNAPSHOT_VECTORS)("%s reads no field the UI does not list", name => {
    const reads = new Set<string>();
    rendered(recording(snapshotVector(name), reads));
    const topLevel = [...reads].map(path => topLevelOf(path));
    expect(topLevel.filter(field => !READABLE.has(field))).toEqual([]);
    // Never the draw, the packageHash, or `rtp.fraction` (W-54, W-56).
    expect(
      [...reads]
        .filter(path => path.startsWith("config"))
        .filter(path => !CONFIG_READABLE.has(path)),
    ).toEqual([]);
    // Display-only numbers are never read (W-34).
    expect([...reads].filter(path => path.endsWith(".normalized"))).toEqual([]);
  });
});

describe("status details (W-31 to W-33)", () => {
  it("shows closeReason expired beside a canceled status", () => {
    const ui = rendered(snapshotVector("coinflip-canceled-expired-no-action"));
    expect(statusHeading(ui.host)).toBe(m["status.canceled"]);
    expect(allText(ui.host)).toContain(m["detail.canceled"]);
    expect(allText(ui.host)).toContain(m["detail.expired"]);
  });

  it("shows closeReason expired beside a won status", () => {
    const ui = rendered(snapshotVector("cashorcrash-won-expired"));
    expect(statusHeading(ui.host)).toBe(m["status.settled"]);
    expect(allText(ui.host)).toContain(m["detail.expired"]);
  });

  it("does not show the expiry words without closeReason", () => {
    const ui = rendered(snapshotVector("coinflip-canceled"));
    expect(allText(ui.host)).not.toContain(m["detail.expired"]);
  });

  it("shows won as final, with no credit wait or progress", () => {
    const ui = rendered(snapshotVector("coinflip-won"));
    expect(allText(ui.host)).not.toMatch(/credit|waiting|pending/iu);
    expect(ui.host.querySelector(".se-icon--progress")).toBeNull();
  });

  it("shows the multiplier of an active round, for display", () => {
    const ui = rendered(snapshotVector("cashorcrash-active-row2"));
    expect(allText(ui.host)).toContain(m["label.multiplier"]);
  });

  it("locks every input while starting or resolving, in its place (W-57)", () => {
    for (const name of ["coinflip-starting", "coinflip-resolving"]) {
      const ui = rendered(snapshotVector(name));
      const buttons = ui.host.querySelectorAll<HTMLButtonElement>(
        ".se-controls button, .se-bet-slot button",
      );
      const field = ui.host.querySelector('[role="spinbutton"]');
      // The stepper and the start control keep their places, locked; with no
      // stake from the shell, the stepper shows none rather than a guess.
      expect(buttons.length).toBeGreaterThan(0);
      expect([...buttons].every(b => b.disabled)).toBe(true);
      expect(field?.getAttribute("aria-disabled")).toBe("true");
      expect(field?.getAttribute("aria-valuetext")).toBe("–");
      expect(ui.host.querySelector("input")).toBeNull();
    }
  });

  it("shows the round's stake in the locked stepper as the Snapshot formats it (W-34)", () => {
    const snapshot = snapshotVector("coinflip-starting");
    const stake = snapshot.bet.maxBet;
    const ui = mount();
    ui.app.accept(
      {
        kind: "snapshot",
        snapshot,
        check: { ...HELD, bet: { value: stake.value, unit: stake.unit } },
      },
      "poll",
    );
    const field = ui.host.querySelector('[role="spinbutton"]');
    expect(field?.getAttribute("aria-valuetext")).toBe(stake.formatted);
    expect(field?.querySelector(".se-stepper__value")?.textContent).toBe(
      stake.formatted,
    );
  });

  it("shows the bet stepper with the balance when idle, preset to defaultBet", () => {
    const snapshot = snapshotVector("coinflip-idle");
    const ui = rendered(snapshot);
    const field = ui.host.querySelector('[role="spinbutton"]');
    expect(ui.host.querySelectorAll(".se-rail__mark")).toHaveLength(3);
    // `aria-valuenow` is the option's index, never the amount (W-34).
    expect(field?.getAttribute("aria-valuenow")).toBe("0");
    expect(field?.getAttribute("aria-valuetext")).toBe(
      snapshot.bet.defaultBet.formatted,
    );
    expect(field?.getAttribute("aria-label")).toBe(m["label.bet"]);
    expect(allText(ui.host)).toContain(`${m["label.balance"]} €100.00`);
  });

  it("starts with the selected bet's Amount fields when start is wired", () => {
    const ui = mount();
    const started: string[] = [];
    ui.app.connect({
      readSnapshot: () =>
        Promise.resolve({
          kind: "snapshot",
          snapshot: snapshotVector("coinflip-idle"),
        }),
      intents: { start: bet => started.push(`${bet.value} ${bet.unit}`) },
    });
    ui.app.accept(
      { kind: "snapshot", snapshot: snapshotVector("coinflip-idle") },
      "poll",
    );
    ui.host
      .querySelector<HTMLButtonElement>('[data-focus-key="bet-plus"]')
      ?.click();
    buttonNamed(ui.host, m["action.placeBet"])?.click();
    expect(started).toEqual(["500 EUR"]);
  });
});

describe("stale responses (W-29)", () => {
  it("ignores a Snapshot whose version is lower than the last accepted", () => {
    const won = snapshotVector("coinflip-won");
    const ui = rendered(won);
    const older = snapshotVector("coinflip-resolving");
    expect(older.version).toBeLessThan(won.version);
    ui.app.accept({ kind: "snapshot", snapshot: older }, "poll");
    expect(statusHeading(ui.host)).toBe(m["status.settled"]);
  });
});
