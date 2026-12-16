// Test-only: the Wrapper's UI showing one book round, its start offered, with
// the overlap view of the menu's recent rounds (W-100) and, if given, a seed
// view (W-83), for the menu's tests.

import type { RoundCheck, SnapshotInput } from "../round-input.ts";
import type { OverlapView, SeedView } from "../view-options.ts";
import { mount } from "./app.ts";
import { snapshotVector } from "./vectors.ts";

export const WON = snapshotVector("book-playback-won-rtp");
export const ROUND_A = "01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c01";
export const ROUND_B = "01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c02";

const READY: RoundCheck = {
  verdict: "ready",
  outOfSync: false,
  cashOutOffered: false,
};

/** A book round of `WON`'s session, `starting`, with id `roundId`. */
export const starting = (roundId: string): SnapshotInput => {
  const { payout: _payout, ...rest } = WON;
  return { ...rest, roundId, status: "starting", version: 3 };
};

/** The UI showing `snapshot`, its start offered, and `overlap` if any. */
export const shown = (
  snapshot: SnapshotInput,
  overlap?: OverlapView,
  seed?: SeedView,
) => {
  const ui = mount();
  ui.app.connect({
    readSnapshot: () => new Promise(() => {}),
    intents: { start: () => {}, ...(seed === undefined ? {} : { seed }) },
  });
  ui.app.accept({ kind: "snapshot", snapshot, check: READY }, "poll");
  ui.app.overlap(overlap);
  return ui;
};

export const view = (more: Partial<OverlapView> = {}): OverlapView => ({
  full: false,
  fullForFree: false,
  recent: () => [],
  ...more,
});
