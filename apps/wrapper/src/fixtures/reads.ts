// Test-only: later Snapshots of the shown round, and how many reads the
// session served over time.

import type { SessionRead, ValidSnapshotV2 } from "@intraverse/se-client-shell";

import { validSnapshot } from "./fake-session.ts";
import { ACTIVE, activeId, type Wired } from "./wired.ts";

export const active: ValidSnapshotV2 = validSnapshot(ACTIVE);

/** A later Snapshot of the round, with `fields`. */
export const roundRead = (
  fields: Partial<ValidSnapshotV2>,
  later = 1,
): SessionRead => ({
  kind: "snapshot",
  snapshot: {
    ...active,
    ...fields,
    roundId: activeId,
    version: active.version + later,
  } as ValidSnapshotV2,
});

/** The reads the session served while the clock moved `ms`. */
export const readsOver = async (ui: Wired, ms: number): Promise<number> => {
  const before = ui.fake.served();
  await ui.step(ms);
  return ui.fake.served() - before;
};
