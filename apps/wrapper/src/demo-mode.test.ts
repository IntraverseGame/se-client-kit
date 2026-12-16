// W-102: a demo session (`context.mode` is "demo") shows the "Demo · play
// money" badge in the bar's balance slot in every state that has a Snapshot,
// as text; INSUFFICIENT_FUNDS says only "Lower your bet."; and no deposit
// control is offered, the lobby untouched. A real session shows none of it.

import { describe, expect, it } from "vitest";

import { alertText, linkNamed, mount, statusHeading } from "./fixtures/app.ts";
import { CHECKED, HELD, screenAfter, shownOf } from "./fixtures/screen.ts";
import { demoOf, problemVector, snapshotVector } from "./fixtures/vectors.ts";
import { messagesFor } from "./messages.ts";
import type { SnapshotRead } from "./round-input.ts";

const m = messagesFor("en").messages;
const BADGE = m["demo.badge"];

const demoRead = (vector: string, check?: typeof HELD): SnapshotRead => {
  const snapshot = demoOf(snapshotVector(vector));
  return check === undefined
    ? { kind: "snapshot", snapshot }
    : { kind: "snapshot", snapshot, check };
};

describe("the demo badge (W-102)", () => {
  it("says it in words, once, in the balance slot", () => {
    expect(BADGE).toBe("Demo · play money");
    const screen = screenAfter(demoRead("coinflip-idle"));
    const slot = screen.host.querySelector(".se-balance");
    expect(slot?.matches("[data-demo]")).toBe(true);
    expect(slot?.querySelectorAll(".se-demo-badge")).toHaveLength(1);
    expect(shownOf(screen).balance).toContain(BADGE);
    expect(shownOf(screen).balance).toContain(m["label.balance"]);
  });

  it.each([
    ["idle", demoRead("coinflip-idle")],
    ["active, checked", demoRead("coinflip-active", CHECKED)],
    ["active, still checked", demoRead("coinflip-active", HELD)],
    ["won", demoRead("coinflip-won", CHECKED)],
  ])("shows on %s", (_name, read) => {
    expect(shownOf(screenAfter(read)).balance).toContain(BADGE);
  });

  it("shows on a cover that hides the balance, the figure gone", () => {
    const screen = screenAfter(demoRead("coinflip-idle"));
    screen.app.block("session-ended");
    const slot = screen.host.querySelector(".se-balance");
    expect(slot?.textContent).toContain(BADGE);
    expect(slot?.textContent).not.toContain(m["label.balance"]);
  });

  it("is absent while loading, and on a real session", () => {
    expect(shownOf(screenAfter()).balance).not.toContain(BADGE);
    const real = screenAfter({
      kind: "snapshot",
      snapshot: snapshotVector("coinflip-idle"),
    });
    expect(shownOf(real).balance).not.toContain(BADGE);
    expect(real.host.querySelector(".se-demo-badge")).toBeNull();
    expect(real.host.querySelector(".se-balance[data-demo]")).toBeNull();
  });
});

const withProblem = (snapshot: ReturnType<typeof snapshotVector>) => {
  const ui = mount();
  ui.connect();
  ui.app.accept({ kind: "snapshot", snapshot }, "poll");
  ui.app.accept(
    { kind: "problem", problem: problemVector("problem-insufficient-funds") },
    "poll",
  );
  return ui;
};

describe("INSUFFICIENT_FUNDS in demo (W-42, W-102)", () => {
  it("says lower your bet, with no deposit control, and keeps the lobby and the idle view", () => {
    const ui = withProblem(demoOf(snapshotVector("coinflip-idle")));
    expect(alertText(ui.host)).toContain(m["error.insufficientFunds"]);
    expect(alertText(ui.host)).toContain(m["error.insufficientFundsDemo"]);
    expect(alertText(ui.host)).not.toContain(m["error.INSUFFICIENT_FUNDS"]);
    // The Snapshot still carries a deposit link; the Wrapper never offers it.
    expect(
      demoOf(snapshotVector("coinflip-idle")).context.links?.deposit,
    ).toBeDefined();
    expect(linkNamed(ui.host, m["action.deposit"])).toBeUndefined();
    expect(linkNamed(ui.host, m["action.lobby"])).toBeDefined();
    expect(statusHeading(ui.host)).toBe(m["status.idle"]);
  });

  it("keeps the real copy and the deposit link on a real session", () => {
    const ui = withProblem(snapshotVector("coinflip-idle"));
    expect(alertText(ui.host)).toContain(m["error.INSUFFICIENT_FUNDS"]);
    expect(linkNamed(ui.host, m["action.deposit"])).toBeDefined();
  });
});
