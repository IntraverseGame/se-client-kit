// The Snapshot the session reads: either rule set's (W-82). A `se.snapshot/1`
// document runs the `block` flow and a `se.snapshot/2` document the
// `player-seed` flow; the session layer carries both and branches on `schema`.

import type {
  ValidSnapshot,
  ValidSnapshotV2,
} from "@intraverse/se-client-snapshot";

export type AnySnapshot = ValidSnapshot | ValidSnapshotV2;

/** A `se.snapshot/2` document (the `player-seed` rule set). */
export const isV2 = (snapshot: AnySnapshot): snapshot is ValidSnapshotV2 =>
  snapshot.schema === "se.snapshot/2";

/** A `se.snapshot/1` document (the `block` rule set). */
export const isV1 = (snapshot: AnySnapshot): snapshot is ValidSnapshot =>
  snapshot.schema === "se.snapshot/1";
