// W-56, W-57: the bar's slot for the return to player's row is marked
// (`data-rtp`, a taller status slot under 62rem) only in a book game whose
// Snapshot carries `config.rtp`, in every state of that game; a steps game, and
// a book game without an RTP, keep the slim slot (decided by the human,
// 2026-12-11).

import { describe, expect, it } from "vitest";

import { mount } from "./fixtures/app.ts";
import { snapshotVector } from "./fixtures/vectors.ts";
import type { SnapshotInput } from "./round-input.ts";

const marked = (snapshot: SnapshotInput): boolean => {
  const ui = mount();
  ui.app.accept({ kind: "snapshot", snapshot }, "poll");
  return (
    ui.host.querySelector<HTMLElement>(".se-bar")?.dataset["rtp"] !== undefined
  );
};

describe("the bar's taller status slot (W-56)", () => {
  it.each([
    "coinflip-idle",
    "coinflip-starting",
    "coinflip-active",
    "coinflip-won",
    "coinflip-lost",
    "coinflip-canceled",
    "cashorcrash-active-row2",
  ])("is not on a steps game's bar (%s)", name => {
    expect(marked(snapshotVector(name))).toBe(false);
  });

  it.each([
    "book-lifecycle-idle",
    "book-lifecycle-starting-bound",
    "book-lifecycle-won",
    "book-lifecycle-lost",
    "book-playback-won-rtp",
  ])("is on a book game's bar with an RTP (%s)", name => {
    expect(marked(snapshotVector(name))).toBe(true);
  });

  it("is not on a book game's bar without an RTP", () => {
    const { config, ...rest } = snapshotVector("book-lifecycle-idle");
    const { rtp: _rtp, ...withoutRtp } = config;
    expect(marked({ ...rest, config: withoutRtp })).toBe(false);
  });
});
